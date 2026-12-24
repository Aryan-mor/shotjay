import { z } from "zod";
import { mediaKindSchema, millisecondsSchema } from "@packages/db/files/file-schema";
import { clipSchema } from "../picture/clip";

export const previewInputSchema = clipSchema.omit({ duration: true }).extend({
  /** A folder of the library for unfinished files. */
  cache: z.string(),
  end: millisecondsSchema,
  hasSound: z.boolean(),
  kind: mediaKindSchema,
  start: millisecondsSchema,
  /** The file to make. */
  target: z.string(),
});
export type PreviewInput = z.infer<typeof previewInputSchema>;
