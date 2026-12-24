import { z } from "zod";
import { millisecondsSchema } from "@packages/db/files/file-schema";
import { pictureSetSchema, scoresSchema } from "@packages/db/moments/moment-schema";

export const splitSchema = z.object({
  moments: z.array(
    z.object({
      end: millisecondsSchema,
      pictures: z.array(millisecondsSchema).nonempty(),
      scores: scoresSchema.nullable(),
      start: millisecondsSchema,
    }),
  ),
  pictureSet: pictureSetSchema,
});
export type Split = z.infer<typeof splitSchema>;

/** Where the split step works, all inside the library. */
export const splitFoldersSchema = z.object({
  /** For unfinished files. */
  cache: z.string(),
  /** The thumbnails of this file. Each run adds a folder of its own. */
  pictures: z.string(),
});
export type SplitFolders = z.infer<typeof splitFoldersSchema>;
