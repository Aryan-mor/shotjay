import { z } from "zod";
import type { Database } from "@packages/db/database";
import type { MarkSource, MarkValue } from "@packages/db/marks/mark-schema";
import { FLAG_ON, UNSET, type Flag } from "@packages/db/marks/mark-values";
import { deleteMark, listLostMarks, saveMarks } from "@packages/db/marks/query";
import {
  labelGroupSchema,
  labelsSchema,
  labelValueSchema,
} from "@packages/db/moments/label-schema";
import { LABEL_GROUPS, LABELS, NO_LABEL, type LabelGroup } from "@packages/db/moments/labels";
import { momentIdSchema, type MomentId } from "@packages/db/moments/moment-schema";
import { findFileStretch, findMoment, findUsedFilters } from "@packages/db/moments/query";
import type { Moment } from "@packages/db/moments/table";
import { defineCommand } from "../define-command";

/** As many as an agent can read at a time. */
const MOST_SUGGESTIONS = 40;

const labelMarkSchema = z
  .object({
    group: labelGroupSchema,
    id: momentIdSchema,
    /** `none` when no label of the group fits, or `unset` to take back what was said. */
    value: z.enum([...labelValueSchema.options, UNSET]),
  })
  .refine(
    ({ group, value }) => [...LABELS[group], NO_LABEL, UNSET].some((known) => known === value),
    "This label belongs to another group",
  );

const getMoment = (db: Database, id: MomentId): Moment => {
  const moment = findMoment(db, id);
  if (!moment) {
    throw new Error("This moment is no longer in the library");
  }
  return moment;
};

const labelMarks = (
  { end, fileId, start }: Moment,
  source: MarkSource,
  labels: Partial<Record<LabelGroup, MarkValue | undefined>>,
) =>
  LABEL_GROUPS.flatMap((group) => {
    const value = labels[group];
    return value ? [{ end, fileId, group, source, start, value }] : [];
  });

const markFlag = (
  db: Database,
  moment: Pick<Moment, "end" | "fileId" | "start">,
  group: Flag,
  isOn: boolean,
): number => {
  const { end, fileId, start } = moment;
  const value = isOn ? FLAG_ON : UNSET;
  const mark = { end, fileId, group, source: "user", start, value } as const;
  const [id = 0] = db.transaction((tx) => saveMarks(tx, fileId, [mark]));
  return id;
};

export const MARK_COMMANDS = {
  "marks.delete": defineCommand({
    agents: false,
    description:
      "Delete what was said about a stretch of a file, so that what was said before counts again.",
    effect: "delete",
    input: z.object({ id: z.number().int().positive() }),
    run: ({ db }, { id }) => {
      db.transaction((tx) => {
        deleteMark(tx, id);
      });
    },
  }),
  "marks.lost": defineCommand({
    agents: false,
    description:
      "List what the user said about parts that their files no longer have, because they became shorter.",
    effect: "read",
    input: z.object({}),
    run: ({ db }) => listLostMarks(db),
  }),
  "moments.set-favorite": defineCommand({
    agents: false,
    description: "Make a moment a favorite, or take that back.",
    effect: "write",
    input: z.object({ id: momentIdSchema, isFavorite: z.boolean() }),
    run: ({ db }, { id, isFavorite }) => {
      markFlag(db, getMoment(db, id), "favorite", isFavorite);
    },
  }),
  "moments.set-hidden": defineCommand({
    agents: false,
    description:
      "Leave a moment out of all lists and searches, or show it again. With isWholeFile, every moment of its file. Returns the id of the mark, with which it can be deleted again.",
    effect: "write",
    input: z.object({
      id: momentIdSchema,
      isHidden: z.boolean(),
      isWholeFile: z.boolean().default(false),
    }),
    run: ({ db }, { id, isHidden, isWholeFile }) => {
      const moment = getMoment(db, id);
      const stretch = isWholeFile ? findFileStretch(db, moment.fileId) : moment;
      return markFlag(db, { ...moment, ...stretch }, "hidden", isHidden);
    },
  }),
  "moments.set-label": defineCommand({
    agents: false,
    description:
      "Say what a moment is. It wins over everything that Shotjay, an AI or an agent says, also after the file is looked through again.",
    effect: "write",
    input: labelMarkSchema,
    run: ({ db }, { group, id, value }) => {
      const moment = getMoment(db, id);
      db.transaction((tx) => {
        saveMarks(tx, moment.fileId, labelMarks(moment, "user", { [group]: value }));
      });
    },
  }),
  "moments.suggest-labels": defineCommand({
    agents: true,
    description: `Suggest labels for up to ${MOST_SUGGESTIONS} moments, after looking at their pictures. A new suggestion replaces your earlier one. What the user said always counts more.`,
    effect: "write",
    input: z.object({
      moments: z
        .array(labelsSchema.extend({ id: momentIdSchema }))
        .nonempty()
        .max(MOST_SUGGESTIONS),
    }),
    run: ({ db }, { moments }) => {
      const marks = moments.flatMap(({ id, ...labels }) =>
        labelMarks(getMoment(db, id), "agent", labels),
      );
      db.transaction((tx) => {
        for (const [fileId, ofFile] of Map.groupBy(marks, (mark) => mark.fileId)) {
          saveMarks(tx, fileId, ofFile);
        }
      });
    },
  }),
  "moments.used-filters": defineCommand({
    agents: false,
    description:
      "Say in which groups there are labels, and whether there are favorites and hidden moments.",
    effect: "read",
    input: z.object({}),
    run: ({ db }) => findUsedFilters(db),
  }),
};
