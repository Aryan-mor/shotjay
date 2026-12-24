import { moodAtStart, type Mood } from "./moods";
import { uniformText, wordsOf } from "./uniform-text";

/** "other" has no sentences of its own to correct the search with. */
export type Language = "en" | "fa" | "other";

export interface Query {
  language: Language;
  moods: Mood[];
  /** What to look for in the pictures, without the words for a mood. Can be empty. */
  sentence: string;
  /** Every word, for the names of files and folders. */
  words: string[];
}

const ARABIC_SCRIPT = /\p{Script=Arabic}/u;
const LATIN = /\p{Script=Latin}/u;
const LETTER = /\p{L}/u;
const PERSIAN_ONLY = /[پچژگ]/u;
/** Letters that Arabic has and Persian hardly uses. */
const ARABIC_ONLY = /[ةإ]/u;

/** Latin letters are taken for English. Which other language they are cannot be told. */
const languageOf = (text: string): Language => {
  if (ARABIC_SCRIPT.test(text)) {
    return PERSIAN_ONLY.test(text) || !ARABIC_ONLY.test(text) ? "fa" : "other";
  }
  return LATIN.test(text) || !LETTER.test(text) ? "en" : "other";
};

/** Next to a mood these say nothing about the picture, as in "a happy moment". */
const FILLERS = new Set(
  wordsOf(
    "a an and in moment moments of photo photos picture scene scenes shot shots some the very video videos with " +
      "با در را عکس فیلم لحظات لحظه خیلی شات صحنه ها های ی یک و",
  ),
);

const takeMoods = (text: string): Pick<Query, "moods" | "sentence"> => {
  const typed = text.split(/\s+/);
  const moods = new Set<Mood>();
  const rest: string[] = [];
  let index = 0;
  while (index < typed.length) {
    const found = moodAtStart(typed.slice(index).map((word) => wordsOf(word).join(" ")));
    if (found) {
      moods.add(found.mood);
    } else {
      rest.push(typed[index] ?? "");
    }
    index += found?.length ?? 1;
  }
  const sentence = rest.join(" ");
  const saysMore = moods.size === 0 || wordsOf(sentence).some((word) => !FILLERS.has(word));
  return { moods: [...moods], sentence: saysMore ? sentence : "" };
};

/** Finds out what a typed text asks for. Without `withMoods`, every word counts as it is. */
export const readQuery = (typed: string, withMoods: boolean): Query => {
  const language = languageOf(typed);
  // The model gets other languages as they were typed. Persian letters would be wrong in Arabic.
  const text = language === "fa" ? uniformText(typed) : typed.normalize("NFC").trim();
  return {
    language,
    words: wordsOf(text),
    ...(withMoods ? takeMoods(text) : { moods: [], sentence: text }),
  };
};
