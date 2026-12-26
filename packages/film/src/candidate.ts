import { z } from "zod";

/** A stretch of a file that a film may use. Its short name is all that a director sees of the file. */
export const candidateSchema = z.object({
  /** The names of the acts of the recipe that it may fit. */
  acts: z.array(z.string()),
  /** When it was filmed, as 2024-05-01 14:30. */
  day: z.string().nullable(),
  /** In milliseconds, as everywhere in the library. */
  end: z.number().int().nonnegative(),
  fileId: z.uuid(),
  id: z.string(),
  isFavorite: z.boolean(),
  kind: z.enum(["photo", "video"]),
  /** The short names of the people in it. */
  people: z.array(z.string()),
  quality: z.number().nullable(),
  /** Pictures a second of the file. Zero for a photo. */
  rate: z.number().nonnegative(),
  /** What a model saw in it, when one had a close look. */
  seen: z.string().default(""),
  start: z.number().int().nonnegative(),
  /** The search words that found it. */
  why: z.string(),
});
export type Candidate = z.infer<typeof candidateSchema>;

/** How many seconds of it there are. A photo lasts as long as one wants. */
export const secondsOf = ({ end, kind, start }: Candidate): number =>
  kind === "photo" ? Infinity : (end - start) / 1000;
