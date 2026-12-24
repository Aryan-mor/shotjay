import type { CommandOutput } from "@packages/core/commands";
import { LANGUAGES } from "@packages/db/speech/languages";

export type Language = CommandOutput<"library.languages">[number];

/** What the system has no good name for. */
const OWN_NAMES: Partial<Record<Language, string>> = {
  ba: "Bashkir",
  "ku-Kurmanji": "Kurdish (Kurmanji)",
  "ku-Sorani": "Kurdish (Sorani)",
};

const systemNames = new Intl.DisplayNames(["en"], { type: "language" });

export const languageName = (language: Language): string =>
  OWN_NAMES[language] ?? systemNames.of(language) ?? language;

/** Every language that can be heard, in the order of the names. */
export const ALL_LANGUAGES: readonly Language[] = [...LANGUAGES].sort((one, other) =>
  languageName(one).localeCompare(languageName(other)),
);
