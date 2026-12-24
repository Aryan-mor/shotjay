import { z } from "zod";
import { millisecondsSchema } from "../files/file-schema";

export const momentIdSchema = z.uuid().brand<"MomentId">();
export type MomentId = z.infer<typeof momentIdSchema>;

/** The folder with the pictures of one run of the split step. */
export const pictureSetSchema = z.uuid().brand<"PictureSet">();
export type PictureSet = z.infer<typeof pictureSetSchema>;

const share = z.number().min(0).max(1);

/** What the detail pass finds out about a moment. */
export const scoresSchema = z.object({
  bestEnd: millisecondsSchema,
  bestStart: millisecondsSchema,
  /** How much the light jumps between pictures, as a share of full white. */
  flicker: share,
  /** From black to white. */
  light: share,
  /** In decibels below the loudest possible sound. Null without sound. */
  loudness: z.number().max(0).nullable(),
  /** Everything together. Higher is better. */
  quality: share,
  /** How far the picture jumps between two looks at it, as a share of its width. */
  shake: share,
  sharpness: share,
});
export type Scores = z.infer<typeof scoresSchema>;
