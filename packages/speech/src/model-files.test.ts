import { describe, expect, it } from "vitest";
import { LANGUAGES } from "@packages/db/speech/languages";
import { recognizerFile, RECOGNIZERS, speechFiles } from "./model-files";

const namesOf = (languages: readonly string[]): string[] =>
  speechFiles(languages).map(({ name }) => name);

describe("speech model files", () => {
  it("has exactly one recognizer for every language", () => {
    const covered = RECOGNIZERS.flatMap(({ languages }) => languages);
    expect(covered.toSorted()).toEqual(LANGUAGES.toSorted());
  });

  it("can check every file", () => {
    for (const language of LANGUAGES) {
      const { gitBlob, sha256, size } = recognizerFile(language);
      expect(gitBlob ?? sha256, language).toMatch(/^([0-9a-f]{40}|[0-9a-f]{64})$/);
      expect(size, language).toBeGreaterThan(1_000_000);
    }
  });

  it("asks for one file when languages share it", () => {
    expect(namesOf(["fa", "en", "de", "fr"])).toEqual([
      "en-fa.tzf.gz",
      "fr-de.tzf.gz",
      "tinylid.bin.gz",
      "silero_vad.onnx.gz",
    ]);
  });
});
