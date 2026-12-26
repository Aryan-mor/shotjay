import { z } from "zod";

export const songFactsSchema = z.object({
  /** In seconds. */
  beats: z.array(z.number()).min(2, "No beat was found in this sound"),
  duration: z.number().positive(),
  energy: z.array(z.number()),
  rises: z.array(z.number()),
  tempo: z.number(),
});
export type SongFacts = z.infer<typeof songFactsSchema>;

export const foundSongSchema = z.object({
  link: z.string(),
  seconds: z.number().nullable(),
  title: z.string(),
});
export type FoundSong = z.infer<typeof foundSongSchema>;
