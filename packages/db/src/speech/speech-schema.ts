import { z } from "zod";
import { LANGUAGES } from "./languages";

export type { Language } from "./languages";

export const languageSchema = z.enum(LANGUAGES);

export const wordSchema = z.object({
  /** In seconds from the start of the file. */
  end: z.number().nonnegative(),
  start: z.number().nonnegative(),
  text: z.string(),
});
export type Word = z.infer<typeof wordSchema>;

export const sentenceSchema = z.object({
  language: languageSchema,
  words: z.array(wordSchema).nonempty(),
});
export type Sentence = z.infer<typeof sentenceSchema>;
