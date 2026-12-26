import path from "node:path";
import { z } from "zod";
import { personIdSchema } from "@packages/db/faces/face-schema";
import { listNamedPeople } from "@packages/db/faces/query";
import { mediaKindSchema } from "@packages/db/files/file-schema";
import { labelsSchema } from "@packages/db/moments/label-schema";
import { momentIdSchema } from "@packages/db/moments/moment-schema";
import { countMoments, findMoments, MOMENT_ORDERS, readMoments } from "@packages/db/moments/query";
import { sourceIdSchema } from "@packages/db/sources/source-id";
import { mediaKindOf } from "@packages/media/folder/media-kind";
import { defineCommand } from "../define-command";
import { openPreview } from "../previews/open-preview";
import { takeNames } from "../search/person-names";
import { MOST_RESULTS } from "../search/search";
import { SEARCH_IN } from "../search/search-in";
import { searchWithPeople } from "../search/search-with-people";
import { MOMENTS_PER_READ } from "./moment-limits";
import { MOST_PICTURES, readPictures } from "./moment-pictures";

/** More than the model reads. */
const LONGEST_SEARCH = 500;

const filterSchema = labelsSchema.extend({
  /** Inside the source, with `/`. Folders inside it count too. */
  folder: z.string().optional(),
  /** The first day, in the time of this computer. Leaves out files without a date. */
  from: z.iso.date().optional(),
  kind: mediaKindSchema.optional(),
  /** From 0 to 1. Moments that were not measured yet always count. */
  minQuality: z.number().min(0).max(1).optional(),
  onlyFavorites: z.boolean().optional(),
  /** Moments that the user hid. They are left out otherwise. */
  onlyHidden: z.boolean().optional(),
  /** All of them are in the moment. */
  people: z.array(personIdSchema).optional(),
  sourceId: sourceIdSchema.optional(),
  /** The last day, which counts too. */
  to: z.iso.date().optional(),
});

const pictureSchema = z
  .string()
  .refine(path.isAbsolute, "Give the whole path of the picture")
  .refine((file) => mediaKindOf(file) === "photo", "Choose a picture file");

const listSchema = filterSchema.extend({
  limit: z.number().int().positive().optional(),
  /** How many to leave out from the start. */
  offset: z.number().int().nonnegative().default(0),
  order: z.enum(MOMENT_ORDERS).default("place"),
});

export const MOMENT_COMMANDS = {
  "moments.count": defineCommand({
    agents: true,
    description:
      "Count the moments that fit a filter, and how many of them were measured. With from or to, also how many files a date leaves out because they have none.",
    effect: "read",
    input: filterSchema,
    run: ({ db }, filter) => countMoments(db, filter),
  }),
  "moments.find": defineCommand({
    agents: true,
    description:
      "Find moments: stretches of videos with one content, and photos. Returns only their ids, in order. Use moments.read for the rest. Agents get 200 ids at a time, and at most 500: use offset for the next ones, and moments.count for how many there are.",
    effect: "read",
    input: listSchema,
    run: ({ db }, { limit, offset, ...filter }) =>
      findMoments(db, filter).slice(offset, limit && offset + limit),
  }),
  "moments.like-picture": defineCommand({
    // It reads a file outside the library, so only the user chooses it.
    agents: false,
    description: `Find the ${MOST_RESULTS} moments that look most like a picture of the user.`,
    effect: "read",
    input: filterSchema.extend({ file: pictureSchema }),
    run: ({ search }, { file, ...filter }) => search.byPicture(file, filter),
  }),
  "moments.pictures": defineCommand({
    agents: true,
    description: `Show one thumbnail of each of up to ${MOST_PICTURES} moments.`,
    effect: "read",
    input: z.object({ ids: z.array(momentIdSchema).nonempty().max(MOST_PICTURES) }),
    run: ({ db, folder }, { ids }) => readPictures(db, folder, ids),
  }),
  "moments.preview": defineCommand({
    agents: false,
    description: "Make a small file that shows one moment, and return its name.",
    effect: "read",
    input: z.object({ id: momentIdSchema }),
    run: (context, { id }) => openPreview(context, id),
  }),
  "moments.read": defineCommand({
    agents: true,
    description: `Describe up to ${MOMENTS_PER_READ} moments: file, times, best seconds, quality, and labels with who gave them.`,
    effect: "read",
    input: z.object({ ids: z.array(momentIdSchema).max(MOMENTS_PER_READ) }),
    run: ({ db }, { ids }) => readMoments(db, ids),
  }),
  "moments.search": defineCommand({
    agents: true,
    description: `Find the ${MOST_RESULTS} moments that fit a text best (English and Persian work best): what they show, their mood, what is said, or the name of a file, folder or camera. searchIn narrows where to look. Says for each one why it was found. A word for a mood, such as "happy", counts as a mood unless withMoods is false.`,
    effect: "read",
    input: filterSchema.extend({
      text: z.string().trim().min(1).max(LONGEST_SEARCH),
      withMoods: z.boolean().default(true),
      /** A name of a person in the text counts as that person. */
      withNames: z.boolean().default(true),
      searchIn: z
        .array(z.enum(SEARCH_IN))
        .nonempty()
        .default([...SEARCH_IN]),
    }),
    run: ({ db, search }, { searchIn, text, withMoods, withNames, ...filter }) => {
      // A name is found by a face, so only where pictures are searched.
      const isByFace = withNames && searchIn.includes("picture");
      const taken = takeNames(text, isByFace ? listNamedPeople(db) : []);
      return searchWithPeople({ db, search }, taken, { filter, searchIn, text, withMoods });
    },
  }),
  "moments.search-prepare": defineCommand({
    agents: false,
    description: "Get ready for a search, so that the first one is as quick as the others.",
    effect: "read",
    input: z.object({}),
    run: ({ search }) => search.prepare(),
  }),
  "moments.similar": defineCommand({
    agents: true,
    description: `Find the ${MOST_RESULTS} moments that look most like another one.`,
    effect: "read",
    input: filterSchema.extend({ id: momentIdSchema }),
    run: ({ search }, { id, ...filter }) => search.similarTo(id, filter),
  }),
};
