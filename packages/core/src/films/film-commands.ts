import { randomUUID } from "node:crypto";
import { rm } from "node:fs/promises";
import { z } from "zod";
import { personIdSchema } from "@packages/db/faces/face-schema";
import { findPerson } from "@packages/db/faces/query";
import { mediaKindSchema } from "@packages/db/files/file-schema";
import { filmIdSchema, genreSchema, type FilmId } from "@packages/db/films/film-schema";
import { deleteFilm, insertFilm, listFilms, listPlans, updateFilm } from "@packages/db/films/query";
import type { Film } from "@packages/db/films/table";
import { momentIdSchema } from "@packages/db/moments/moment-schema";
import { findSongs } from "@packages/db/songs/query";
import { songIdSchema } from "@packages/db/songs/song-schema";
import { secondsOf } from "@packages/film/candidate";
import { directorRules } from "@packages/film/director-brief";
import { planSchema } from "@packages/film/plan-schema";
import { toTimeline } from "@packages/film/timeline";
import { FILM_RATE } from "@packages/film/vocabulary";
import { defineCommand, type CoreContext } from "../define-command";
import { draftFile } from "../library/library-paths";
import { briefOf, directFilm, redirectFilm } from "./direct-film";
import { findPlanParts, getFilm, readFilmParts, readPlanParts, type FilmParts } from "./film-parts";
import { finishFilm, makeDraft } from "./film-work";
import { hideNames } from "./hide-names";
import { lookCloser } from "./look-closer";
import { changePlan, savePlan, shotChangeSchema } from "./save-plan";
import { drawSheet } from "./sheet";
import {
  chosenCandidates,
  findCandidates,
  isSame,
  joinCandidates,
  joinPeople,
  searchCandidates,
  type NewCandidate,
} from "./shortlist";

const LONGEST_NAME = 80;
const LONGEST_WISH = 4000;
const LENGTH = { least: 10, most: 600 };
const MOST_PEOPLE = 6;
const MOST_SONGS = 6;
const MOST_LOOKS = 6;
const MOST_ADDED = 100;
const MOST_FOUND = 24;

const byId = z.object({ id: filmIdSchema });

const shotChanges = byId.extend({
  removed: z.array(z.string()).default([]),
  shots: z.array(shotChangeSchema).default([]),
});

const wishSchema = z.object({
  /** Only from these folders of the sources, with all folders in them. */
  folders: z.array(z.string().min(1)),
  genre: genreSchema,
  name: z.string().trim().min(1, "Give the film a name").max(LONGEST_NAME),
  people: z.array(personIdSchema).max(MOST_PEOPLE),
  seconds: z.number().int().min(LENGTH.least).max(LENGTH.most),
  songs: z.array(songIdSchema).max(MOST_SONGS),
  usesYouTube: z.boolean(),
  wish: z.string().trim().max(LONGEST_WISH),
});

/** Only for a new film: with a default, a change of one field would empty the others. */
const newWishSchema = wishSchema.extend({
  folders: wishSchema.shape.folders.default([]),
  people: wishSchema.shape.people.default([]),
  songs: wishSchema.shape.songs.default([]),
  usesYouTube: wishSchema.shape.usesYouTube.default(false),
  wish: wishSchema.shape.wish.default(""),
});

const checkParts = (
  { db }: CoreContext,
  { people = [], songs = [] }: Partial<Pick<Film, "people" | "songs">>,
): void => {
  if (people.some((id) => !findPerson(db, id))) {
    throw new Error("This person is no longer in the library");
  }
  if (findSongs(db, songs).length < new Set(songs).size) {
    throw new Error("This song is no longer in the library");
  }
};

const needsOtherMoments = (film: Film, change: Partial<Film>): boolean =>
  (["folders", "genre", "people"] as const).some(
    (field) =>
      change[field] !== undefined && JSON.stringify(change[field]) !== JSON.stringify(film[field]),
  );

const checkIsFree = ({ films }: CoreContext, id: FilmId): void => {
  if (films.isWorking(id)) {
    throw new Error("Shotjay is still working on this film");
  }
};

const summaryOf = ({ candidates, people, songs, ...film }: Film) => ({
  ...film,
  moments: candidates.length,
  people: people.map((id, index) => ({ id, short: `P${index + 1}` })),
  songs: songs.map((id, index) => ({ id, short: `S${index + 1}` })),
});

/** Returns the short names that the film has for them. */
const addCandidates = (
  { db }: CoreContext,
  { film }: FilmParts,
  found: readonly NewCandidate[],
) => {
  const candidates = joinCandidates(film.candidates, found);
  updateFilm(db, film.id, { candidates });
  return candidates
    .filter((one) => found.some((other) => isSame(one, other)))
    .map((candidate) => ({
      id: candidate.id,
      kind: candidate.kind,
      people: candidate.people,
      seconds: secondsOf(candidate),
    }));
};

export const FILM_COMMANDS = {
  "films.add-moments": defineCommand({
    agents: true,
    description:
      "Let a film also use these moments. Returns their short names, which a plan needs. Say in `why` what they show, and in `who` which people of the film you surely saw in all of them, when Shotjay did not recognize them.",
    effect: "write",
    input: byId.extend({
      momentIds: z.array(momentIdSchema).min(1).max(MOST_ADDED),
      who: z.array(z.string()).default([]),
      why: z.string().trim().min(1).max(200),
    }),
    run: (context, { id, momentIds, who, why }) => {
      const parts = readFilmParts(context, id);
      const stranger = who.find((short) => !parts.facts.people.includes(short));
      if (stranger !== undefined) {
        throw new Error(`There is no person ${stranger} in this film`);
      }
      const chosen = chosenCandidates(context, parts, momentIds, why);
      return addCandidates(
        context,
        parts,
        chosen.map((one) => ({ ...one, people: joinPeople(one.people, who) })),
      );
    },
  }),
  "films.brief": defineCommand({
    agents: true,
    description:
      "Everything a director needs to plan a film: the wish, the genre, the songs with their beats, the moments and the format of a plan. Look at moments with films.look before you use them, then send the plan with films.save-plan.",
    effect: "read",
    input: byId,
    run: (context, { id }) => {
      const parts = readFilmParts(context, id);
      return `${directorRules()}\n\n${hideNames(context, parts, briefOf(parts))}`;
    },
  }),
  "films.change-shots": defineCommand({
    agents: true,
    description:
      "Change or remove shots of the newest plan. Give only the fields that change, next to the id of the shot. Returns the problems, or the number of the new version.",
    effect: "write",
    input: shotChanges,
    run: (context, { id, ...change }) => changePlan(context, id, change, "agent"),
  }),
  "films.create": defineCommand({
    agents: true,
    description:
      "Start a new film: its genre, its length in seconds, the people in it, the songs and a wish in plain words.",
    effect: "write",
    input: newWishSchema,
    run: (context, wish) => {
      checkParts(context, wish);
      const id = filmIdSchema.parse(randomUUID());
      insertFilm(context.db, {
        ...wish,
        candidates: [],
        createdAt: new Date(),
        exports: [],
        id,
        notes: [],
        state: "new",
      });
      return id;
    },
  }),
  "films.delete": defineCommand({
    agents: false,
    description: "Delete a film with its plans and its draft. Finished files stay.",
    effect: "delete",
    input: byId,
    run: async (context, { id }) => {
      checkIsFree(context, id);
      deleteFilm(context.db, id);
      await rm(draftFile(context.folder, id), { force: true, maxRetries: 3 });
    },
  }),
  "films.direct": defineCommand({
    // It may cost the user money, and an agent is a director itself.
    agents: false,
    description:
      "Find the moments and a song, plan the film and make a draft, with the services of the user or without any. It takes minutes: films.read tells how far it is.",
    effect: "write",
    input: byId.extend({
      /** What to change in the newest plan, in the words of the user. Empty for a new plan. */
      request: z.string().trim().max(LONGEST_WISH).default(""),
    }),
    run: (context, { id, request }) => {
      getFilm(context, id);
      if (request) {
        readPlanParts(context, id);
      }
      context.films.start(id, (work) =>
        request ? redirectFilm(context, id, request, work) : directFilm(context, id, work),
      );
    },
  }),
  "films.draft": defineCommand({
    agents: true,
    description:
      "Start to make a small, quick version of the newest plan. It takes minutes: ask films.read how far it is, then look at it with films.sheet.",
    effect: "write",
    input: byId,
    run: (context, { id }) => {
      readPlanParts(context, id);
      context.films.start(id, (work) => makeDraft(context, id, work));
    },
  }),
  "films.edit-shots": defineCommand({
    // Only the user may change a shot that the user locked.
    agents: false,
    description: "Change, lock or remove shots of the newest plan, as the user wants them.",
    effect: "write",
    input: shotChanges,
    run: (context, { id, ...change }) => changePlan(context, id, change, "user"),
  }),
  "films.finish": defineCommand({
    agents: true,
    description:
      "Start to make the newest plan in full HD. The files are added to the exports folder of the library. It takes minutes: ask films.read how far it is.",
    effect: "write",
    input: byId.extend({
      forPhone: z.boolean().default(true),
      withoutText: z.boolean().default(true),
    }),
    run: (context, { id, ...finish }) => {
      readPlanParts(context, id);
      context.films.start(id, (work) => finishFilm(context, id, finish, work));
    },
  }),
  "films.list": defineCommand({
    agents: true,
    description: "List the films, the newest first, with their state.",
    effect: "read",
    input: z.object({}),
    run: ({ db }) => listFilms(db).map(summaryOf),
  }),
  "films.look": defineCommand({
    agents: true,
    description:
      "See eight pictures in a row from each of some moments of a film, with their times in seconds. With `who`, only the part around that person.",
    effect: "read",
    input: byId.extend({
      moments: z
        .array(
          z.object({
            from: z.number().nonnegative().default(0),
            id: z.string(),
            seconds: z.number().positive().max(120).default(12),
            who: z.string().optional(),
          }),
        )
        .min(1)
        .max(MOST_LOOKS),
    }),
    run: (context, { id, moments }) => {
      const parts = readFilmParts(context, id);
      return Promise.all(
        moments.map(({ id: short, ...look }) => {
          const candidate = parts.facts.candidates.find((one) => one.id === short);
          if (!candidate) {
            throw new Error(`There is no moment ${short}`);
          }
          return lookCloser(context, parts, candidate, look);
        }),
      );
    },
  }),
  "films.plans": defineCommand({
    agents: true,
    description: "List the versions of the plan of a film, the newest first.",
    effect: "read",
    input: byId,
    run: ({ db }, { id }) =>
      listPlans(db, id).map(({ author, createdAt, version }) => ({ author, createdAt, version })),
  }),
  "films.read": defineCommand({
    agents: true,
    description:
      "Describe a film: its wish, how far the work is, what to know about the last draft, and its newest plan with the second at which each shot begins.",
    effect: "read",
    input: byId,
    run: (context, { id }) => {
      const parts = findPlanParts(context, id);
      const shots = parts ? toTimeline(parts.plan, parts.facts.songs).shots : [];
      const starts = Object.fromEntries(
        shots.map(({ shot, start }) => [shot.id, start / FILM_RATE]),
      );
      return {
        ...summaryOf(getFilm(context, id)),
        plan: parts?.plan ?? null,
        /** Whom the short names in the plan stand for. */
        planPeople: parts?.people.map(({ short, value }) => ({ id: value, short })) ?? [],
        starts,
        version: parts?.version ?? null,
      };
    },
  }),
  "films.restore-plan": defineCommand({
    agents: false,
    description: "Take an earlier version of the plan again, as the newest one.",
    effect: "write",
    input: byId.extend({ version: z.number().int().positive() }),
    run: (context, { id, version }) => {
      const parts = findPlanParts(context, id, version);
      if (!parts) {
        throw new Error("The film has no such version");
      }
      return savePlan(context, id, parts.plan, "user", parts);
    },
  }),
  "films.save": defineCommand({
    agents: true,
    description:
      "Change the name, wish, genre, length, people, songs or folders of a film. Other people, folders or another genre need other moments, so the found ones are forgotten.",
    effect: "write",
    input: byId.extend(wishSchema.partial().shape),
    run: (context, { id, ...change }) => {
      const film = getFilm(context, id);
      checkIsFree(context, id);
      checkParts(context, change);
      updateFilm(context.db, id, {
        ...change,
        ...(needsOtherMoments(film, change) && { candidates: [] }),
      });
    },
  }),
  "films.save-plan": defineCommand({
    agents: true,
    description:
      "Check a plan for a film and save it as a new version. With problems nothing is saved: repair them and send the plan again.",
    effect: "write",
    input: byId.extend({ plan: planSchema }),
    run: (context, { id, plan }) => {
      getFilm(context, id);
      return savePlan(context, id, plan, "agent");
    },
  }),
  "films.search": defineCommand({
    agents: true,
    description:
      "Search the folders of a film for more moments, in words for what a picture shows. They are added to the film. Returns their short names. `who` are short names of people who must all be in it.",
    effect: "write",
    input: byId.extend({
      count: z.number().int().positive().max(MOST_FOUND).default(8),
      kind: mediaKindSchema.optional(),
      text: z.string().trim().min(1).max(200),
      who: z.array(z.string()).default([]),
    }),
    run: async (context, { id, ...wanted }) => {
      const parts = readFilmParts(context, id);
      return addCandidates(context, parts, await searchCandidates(context, parts, wanted));
    },
  }),
  "films.sheet": defineCommand({
    agents: true,
    description: "See one picture of each shot of the draft, 25 at a time.",
    effect: "read",
    input: byId.extend({ page: z.number().int().positive().default(1) }),
    run: async (context, { id, page }) => [await drawSheet(context, id, page)],
  }),
  "films.shortlist": defineCommand({
    agents: true,
    description:
      "Search the footage for moments that fit the genre and the people of a film, on this computer. Moments that were found before stay.",
    effect: "write",
    input: byId,
    run: async (context, { id }) => {
      const parts = readFilmParts(context, id);
      const candidates = joinCandidates(
        parts.film.candidates,
        await findCandidates(context, parts),
      );
      updateFilm(context.db, id, { candidates });
      return { moments: candidates.length };
    },
  }),
  "films.stop": defineCommand({
    agents: true,
    description: "Stop the work on a film. What is ready stays.",
    effect: "write",
    input: byId,
    run: ({ films }, { id }) => {
      films.stop(id);
    },
  }),
};
