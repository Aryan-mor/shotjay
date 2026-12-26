import { rm } from "node:fs/promises";
import { z } from "zod";
import {
  faceIdSchema,
  personIdSchema,
  type FaceId,
  type PersonId,
} from "@packages/db/faces/face-schema";
import { saveMark, type FaceRow } from "@packages/db/faces/marks";
import {
  assignFaces,
  countMomentsOf,
  createPerson,
  deleteAllFaces,
  findFaces,
  findPerson,
  listNamedPeople,
  listPeople,
  listPeopleIn,
  listPersonFaces,
  mergePeople,
  removeEmptyPeople,
  removeRejections,
  savePerson,
} from "@packages/db/faces/query";
import { millisecondsSchema } from "@packages/db/files/file-schema";
import { addMissingJobs, deleteStep } from "@packages/db/jobs/query";
import { readAreFacesOff, saveAreFacesOff } from "@packages/db/library/query";
import { momentIdSchema } from "@packages/db/moments/moment-schema";
import { findMoment } from "@packages/db/moments/query";
import { defineCommand, type CoreContext } from "../define-command";
import { faceFolder, filmTrackFolder } from "../library/library-paths";

const LONGEST_NAME = 80;

const faceIdsSchema = z.array(faceIdSchema).nonempty();
const personIdsSchema = z.array(personIdSchema).nonempty();

const getPerson = ({ db }: CoreContext, id: PersonId) => {
  const person = findPerson(db, id);
  if (!person) {
    throw new Error("This person is no longer in the library");
  }
  return person;
};

const getFaces = ({ db }: CoreContext, ids: readonly FaceId[]): FaceRow[] => {
  const faces = findFaces(db, ids);
  if (faces.length !== ids.length) {
    throw new Error("A face is no longer in the library");
  }
  return faces;
};

/** Says for good that these faces are not the person they were with. */
const takeOut = (context: CoreContext, faces: readonly FaceRow[], into: null | PersonId): void => {
  const { db, faceGroups, faceHistory } = context;
  const ids = faces.map(({ id }) => id);
  faceHistory.remember(
    db,
    ids,
    faces.flatMap(({ personId }) => personId ?? []),
  );
  db.transaction((tx) => {
    for (const face of faces) {
      if (face.personId) {
        saveMark(tx, face, face.personId, false);
      }
      if (into) {
        saveMark(tx, face, into, true);
      }
    }
    assignFaces(tx, ids, into, into !== null);
  });
  faceGroups.forget();
};

export const FACE_COMMANDS = {
  "people.apart": defineCommand({
    agents: false,
    description: "Say that two groups are different people, so that they are never joined.",
    effect: "write",
    input: z.object({ into: personIdSchema, one: personIdSchema }),
    run: (context, { into, one }) => {
      getPerson(context, into);
      getPerson(context, one);
      const { db, faceGroups, faceHistory } = context;
      // A few faces from different places, so that a later split does not lose what was said.
      const faces = listPersonFaces(db, one);
      const marked = [0, 0.5, 1].flatMap(
        (place) => faces[Math.floor(place * (faces.length - 1))] ?? [],
      );
      faceHistory.remember(
        db,
        marked.map(({ id }) => id),
        [one, into],
      );
      db.transaction((tx) => {
        for (const face of marked) {
          saveMark(tx, face, into, false);
        }
      });
      faceGroups.forget();
    },
  }),
  "people.delete-all": defineCommand({
    agents: false,
    description:
      "Delete all face data: faces, their pictures, groups and names. Faces are not searched again until it is turned on.",
    effect: "delete",
    input: z.object({}),
    run: async ({ db, faceGroups, faceHistory, folder, queue }) => {
      db.transaction((tx) => {
        saveAreFacesOff(tx, true);
        deleteAllFaces(tx);
        deleteStep(tx, "faces");
      });
      faceGroups.forget();
      faceHistory.forget();
      queue.startMore();
      for (const saved of [faceFolder(folder), filmTrackFolder(folder)]) {
        await rm(saved, { force: true, maxRetries: 3, recursive: true });
      }
      // A running search can still write pictures. It removes them itself when it ends.
      await queue.faceSearchesDone();
    },
  }),
  "people.in-moment": defineCommand({
    agents: true,
    description: "Say who is in a moment.",
    effect: "read",
    input: z.object({ momentId: momentIdSchema }),
    run: ({ db }, { momentId }) => {
      const moment = findMoment(db, momentId);
      return moment
        ? listPeopleIn(db, moment.fileId, {
            end: millisecondsSchema.parse(moment.end),
            start: millisecondsSchema.parse(moment.start),
          })
        : [];
    },
  }),
  "people.hide": defineCommand({
    agents: false,
    description: "Hide groups, or show them again.",
    effect: "write",
    input: z.object({ ids: personIdsSchema, isHidden: z.boolean() }),
    run: (context, { ids, isHidden }) => {
      for (const id of ids) {
        getPerson(context, id);
      }
      const { db, faceGroups, faceHistory } = context;
      faceHistory.remember(db, [], ids);
      db.transaction((tx) => {
        for (const id of ids) {
          savePerson(tx, id, { isHidden });
        }
      });
      faceGroups.forget();
    },
  }),
  "people.join": defineCommand({
    agents: false,
    description: "Say that groups are the same person. The last one, `into`, stays.",
    effect: "write",
    input: z.object({ from: personIdsSchema, into: personIdSchema }),
    run: (context, { from, into }) => {
      const target = getPerson(context, into);
      const sources = from.filter((id) => id !== into).map((id) => getPerson(context, id));
      const { db, faceGroups, faceHistory } = context;
      const faces = sources.flatMap(({ id }) => listPersonFaces(db, id).map((face) => face.id));
      const joined = [...sources.map(({ id }) => id), into];
      faceHistory.remember(db, faces, joined);
      db.transaction((tx) => {
        removeRejections(tx, joined);
        const name = target.name || (sources.find((source) => source.name)?.name ?? "");
        savePerson(tx, into, { name });
        for (const { id } of sources) {
          mergePeople(tx, id, into);
        }
      });
      faceGroups.forget();
    },
  }),
  "people.list": defineCommand({
    agents: false,
    description:
      "List the groups of faces with names and counts: the named ones first, then the largest.",
    effect: "read",
    input: z.object({}),
    run: ({ db, faceGroups }) => {
      const moments = countMomentsOf(db);
      const people = listPeople(db)
        .map((person) => ({ ...person, moments: moments.get(person.id) ?? 0 }))
        // Keeps the order by size inside both parts.
        .toSorted((one, other) => Number(one.name === "") - Number(other.name === ""));
      return { areOff: readAreFacesOff(db), grouped: faceGroups.finishedCount(), people };
    },
  }),
  "people.names": defineCommand({
    agents: true,
    description: "List the people who have a name.",
    effect: "read",
    input: z.object({}),
    run: ({ db }) => listNamedPeople(db),
  }),
  "people.read": defineCommand({
    agents: false,
    description: "List all faces of one group.",
    effect: "read",
    input: z.object({ id: personIdSchema }),
    run: (context, { id }) => {
      const { isHidden, name } = getPerson(context, id);
      const faces = listPersonFaces(context.db, id).map((face) => ({
        fileId: face.fileId,
        id: face.id,
      }));
      return { faces, id, isHidden, name };
    },
  }),
  "people.remove-face": defineCommand({
    agents: false,
    description: "Say that faces are not this person.",
    effect: "write",
    input: z.object({ faceIds: faceIdsSchema }),
    run: (context, { faceIds }) => {
      takeOut(context, getFaces(context, faceIds), null);
    },
  }),
  "people.rename": defineCommand({
    agents: false,
    description: "Give a group a name, or take it away with an empty one.",
    effect: "write",
    input: z.object({
      id: personIdSchema,
      name: z.string().trim().max(LONGEST_NAME),
    }),
    run: (context, { id, name }) => {
      getPerson(context, id);
      context.faceHistory.remember(context.db, [], [id]);
      savePerson(context.db, id, { name });
      context.faceGroups.forget();
    },
  }),
  "people.split": defineCommand({
    agents: false,
    description: "Move faces out of a group into a new one, because they are someone else.",
    effect: "write",
    input: z.object({ faceIds: faceIdsSchema }),
    run: (context, { faceIds }) => {
      const faces = getFaces(context, faceIds);
      const person = createPerson(context.db);
      takeOut(context, faces, person);
      return person;
    },
  }),
  "people.suggestions": defineCommand({
    agents: false,
    description: "List pairs of groups that may be the same person.",
    effect: "read",
    input: z.object({}),
    run: ({ faceGroups }) => faceGroups.guess(),
  }),
  "people.turn-on": defineCommand({
    agents: false,
    description: "Search faces again after all face data was deleted.",
    effect: "write",
    input: z.object({}),
    run: ({ db, queue }) => {
      db.transaction((tx) => {
        saveAreFacesOff(tx, false);
        addMissingJobs(tx);
      });
      queue.startMore();
    },
  }),
  "people.undo": defineCommand({
    agents: false,
    description: "Take back the last change to names or groups.",
    effect: "write",
    input: z.object({}),
    run: ({ db, faceGroups, faceHistory }) => {
      const isUndone = faceHistory.undo(db);
      removeEmptyPeople(db);
      faceGroups.forget();
      return isUndone;
    },
  }),
};
