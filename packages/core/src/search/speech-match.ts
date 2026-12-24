import type { Database } from "@packages/db/database";
import type { MomentId } from "@packages/db/moments/moment-schema";
import { matchSentences, readSentences } from "@packages/db/speech/query";
import { uniformWords } from "./uniform-text";

export interface Said {
  at: number;
  text: string;
}

export interface SpeechHit {
  /** The typed words are said in this order, and there are at least two. */
  isPhrase: boolean;
  /** How many words were typed. */
  words: number;
  /** The sentence in which they were found, and its start in the file, in milliseconds. */
  said: Said;
}

const SHORTEST = 2;
const MOST_SENTENCES = 500;

/** One Latin or Arabic letter says too little. One Chinese character can be a word. */
const isTooShort = (text: string): boolean =>
  text.length < SHORTEST && !/\p{Script=Han}/u.test(text);

const quote = (words: string): string => `"${uniformWords(words)}"*`;

/** The moments in which the typed words are said. Each word may be the beginning of one. */
export const createSpeechMatch = (
  db: Database,
  words: readonly string[],
): Map<MomentId, SpeechHit> => {
  const hits = new Map<MomentId, SpeechHit>();
  if (isTooShort(words.join(""))) {
    return hits;
  }
  const take = (match: string, isPhrase: boolean): void => {
    const ids = matchSentences(db, match, MOST_SENTENCES);
    const sentences = new Map(readSentences(db, ids).map((sentence) => [sentence.id, sentence]));
    // In the order of the search, so that the best sentence of a moment counts.
    for (const id of ids) {
      const sentence = sentences.get(id);
      if (sentence && !hits.has(sentence.momentId)) {
        hits.set(sentence.momentId, {
          isPhrase,
          said: { at: sentence.start, text: sentence.text },
          words: words.length,
        });
      }
    }
  };
  if (words.length >= SHORTEST) {
    take(quote(words.join(" ")), true);
  }
  take(words.map(quote).join(" "), false);
  return hits;
};
