import { z } from "zod";
import { colorProfileSchema } from "@packages/db/files/color-profile-schema";
import { mediaKindSchema, millisecondsSchema } from "@packages/db/files/file-schema";

export const shotInputSchema = z.object({
  /** A folder of the library for unfinished files. */
  cache: z.string(),
  file: z.string(),
  frames: z.number().int().positive(),
  hasSound: z.boolean(),
  kind: mediaKindSchema,
  profile: colorProfileSchema,
  /** Frames a second, such as "30000/1001". All shots of a video have the same. */
  rate: z.string(),
  start: millisecondsSchema,
  /** The file to make. */
  target: z.string(),
});
export type ShotInput = z.infer<typeof shotInputSchema>;

export const joinInputSchema = z.object({
  /** Where the shots are. */
  folder: z.string(),
  /** Their names, in order. */
  shots: z.array(z.string()).min(1),
  /** The file to make. */
  target: z.string(),
});
export type JoinInput = z.infer<typeof joinInputSchema>;
