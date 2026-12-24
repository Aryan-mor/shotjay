import { z } from "zod";
import { millisecondsSchema } from "@packages/db/files/file-schema";
import { momentIdSchema, scoresSchema } from "@packages/db/moments/moment-schema";
import { clipSchema } from "../picture/clip";

export const measureInputSchema = clipSchema.extend({
  /** A folder of the library for unfinished files. */
  cache: z.string(),
  hasSound: z.boolean(),
  moments: z.array(
    z.object({ end: millisecondsSchema, id: momentIdSchema, start: millisecondsSchema }),
  ),
});
export type MeasureInput = z.infer<typeof measureInputSchema>;

export const measureSchema = z.array(z.object({ id: momentIdSchema, scores: scoresSchema }));
export type Measured = z.infer<typeof measureSchema>;
