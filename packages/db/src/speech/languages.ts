/** The languages that the speech models can recognize, as the models name them. */
export const LANGUAGES = [
  ...([
    "fa",
    "en",
    "af",
    "am",
    "ar",
    "as",
    "az",
    "ba",
    "be",
    "bg",
    "bn",
    "bs",
    "cs",
    "da",
    "de",
  ] as const),
  ...([
    "el",
    "es",
    "et",
    "fi",
    "fr",
    "gu",
    "he",
    "hi",
    "hr",
    "hu",
    "hy",
    "id",
    "is",
    "it",
  ] as const),
  ...(["ja", "ka", "kk", "km", "kn", "ko", "ku-Kurmanji", "ku-Sorani", "ky", "lo", "lt"] as const),
  ...([
    "lv",
    "mk",
    "ml",
    "mn",
    "mr",
    "ms",
    "my",
    "nl",
    "no",
    "or",
    "pa",
    "pl",
    "pt",
    "ro",
  ] as const),
  ...([
    "ru",
    "si",
    "sk",
    "sl",
    "sq",
    "sr",
    "sv",
    "ta",
    "te",
    "tg",
    "th",
    "tk",
    "tr",
    "tt",
  ] as const),
  ...(["uk", "ur", "uz", "vi", "yue", "zh"] as const),
];

export type Language = (typeof LANGUAGES)[number];

/** What a new library listens for. The first is the default. */
export const DEFAULT_LANGUAGES: readonly Language[] = ["fa", "en"];

/** Written without a space between words. */
const UNSPACED: ReadonlySet<Language> = new Set(["ja", "km", "lo", "my", "th", "yue", "zh"]);

/** Its recognizer gives characters or parts of words, so their number says nothing. */
export const isUnspaced = (language: Language): boolean => UNSPACED.has(language);

/** Puts recognized words together the way the language is written. */
export const joinWords = (words: readonly { text: string }[], language: Language): string =>
  words.map(({ text }) => text).join(UNSPACED.has(language) ? "" : " ");
