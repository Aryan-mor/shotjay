import { z } from "zod";
import { CUES } from "@packages/film/vocabulary";

const seconds = z.number().nonnegative();

export const mixInputSchema = z.object({
  cues: z.array(z.object({ at: seconds, cue: z.enum(CUES) })),
  music: z.array(
    z.object({
      at: seconds,
      end: z.enum(["cut", "fade", "tape-stop"]),
      file: z.string(),
      from: seconds,
      join: z.enum(["cut", "fade"]),
      seconds: z.number().positive(),
    }),
  ),
  /** The length of the film. */
  seconds: z.number().positive(),
  /** The sound file to make. */
  target: z.string(),
  /** An empty folder for unfinished files. */
  work: z.string(),
});
export type MixInput = z.infer<typeof mixInputSchema>;

export const loudnessSchema = z.object({
  /** In LUFS. */
  loudness: z.number(),
  /** The highest value, in decibels. */
  peak: z.number(),
});
export type Loudness = z.infer<typeof loudnessSchema>;
