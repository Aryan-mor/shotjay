const REPLACEMENTS: readonly [RegExp, string][] = [
  [/[يى]/g, "ی"],
  [/ك/g, "ک"],
  // The half-space, which Persian writes inside a word.
  [/\u200C/g, " "],
  // Marks for short vowels, and the line that makes a word longer.
  [/[\u064B-\u0652\u0670\u0640]/g, ""],
];

/** Persian text can be typed in several ways that look the same. This makes them equal. */
export const uniformText = (text: string): string =>
  REPLACEMENTS.reduce((all, [from, to]) => all.replace(from, to), text.normalize("NFC")).trim();

/** The words of a text in the form that is compared. */
export const wordsOf = (text: string): string[] =>
  uniformText(text)
    .toLowerCase()
    .replaceAll("آ", "ا")
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter((word) => word !== "");

/** A character of a script that is written without spaces between words. */
const UNSPACED =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/gu;

/**
 * The form in which words are saved for the full-text search, and looked for. Characters of unspaced
 * scripts stand alone, so that any part of a sentence can be found.
 */
export const uniformWords = (text: string): string =>
  wordsOf(text.replace(UNSPACED, " $& ")).join(" ");
