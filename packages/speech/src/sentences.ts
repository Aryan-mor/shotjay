import type { Language, Sentence, Word } from "@packages/db/speech/speech-schema";

/** A pause this long, in seconds, starts a new sentence. */
const PAUSE = 0.6;
const SENTENCE_END = /[.!?؟…。！？।॥۔။።]$/u;

const endsBefore = (last: Word, next: Word): boolean =>
  SENTENCE_END.test(last.text) || next.start - last.end >= PAUSE;

export const toSentences = (words: readonly Word[], language: Language): Sentence[] => {
  const sentences: Sentence[] = [];
  for (const word of words) {
    const current = sentences.at(-1);
    const last = current?.words.at(-1);
    if (current && last && !endsBefore(last, word)) {
      current.words.push(word);
    } else {
      sentences.push({ language, words: [word] });
    }
  }
  return sentences;
};
