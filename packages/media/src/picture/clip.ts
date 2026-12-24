import { z } from "zod";
import { colorProfileSchema } from "@packages/db/files/color-profile-schema";
import { millisecondsSchema } from "@packages/db/files/file-schema";

/** A video, with what has to be known to read its pictures. */
export const clipSchema = z.object({
  duration: millisecondsSchema,
  file: z.string(),
  /** As it is shown, after a rotation. */
  height: z.number().int().positive(),
  profile: colorProfileSchema,
  width: z.number().int().positive(),
});
export type Clip = z.infer<typeof clipSchema>;
