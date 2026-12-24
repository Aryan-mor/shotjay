import { describe, expect, it } from "vitest";
import type { Language, Word } from "@packages/db/speech/speech-schema";
import { groupParts } from "./groups";
import { toSentences } from "./sentences";
import { SAMPLE_RATE } from "./sound";
import { transcribe, type SpeechEngine } from "./transcribe";

const word = (start: number, text: string, end = start + 0.2): Word => ({ end, start, text });

/** Hears two words in English and one in Persian, and is as sure as the test says. */
const engine = (probability: number, tried: Language[]): SpeechEngine => ({
  detect: () => ({ language: "fa", probability }),
  findSpeech: () => Promise.resolve([{ end: 12, start: 10 }]),
  recognize: (_sound, language) => {
    tried.push(language);
    return language === "en" ? [word(1, "two"), word(1.3, "words")] : [word(1, "one")];
  },
});

const read = (start: number, end: number): Promise<Float32Array> =>
  Promise.resolve(new Float32Array(end - start));

const hear = (speech: SpeechEngine) => transcribe(speech, read, 20 * SAMPLE_RATE, ["fa", "en"]);

describe("transcribe", () => {
  it("takes a sure language, and gives times in the file", async () => {
    const tried: Language[] = [];
    const [sentence] = await hear(engine(0.9, tried));
    expect(tried).toEqual(["fa"]);
    expect(sentence?.words[0]?.start).toBeCloseTo(10.7);
  });

  it("tries every language when unsure, and keeps the one with more words", async () => {
    const tried: Language[] = [];
    const [sentence] = await hear(engine(0.1, tried));
    expect(tried).toEqual(["fa", "en"]);
    expect(sentence?.language).toBe("en");
  });
});

describe("groupParts", () => {
  it("joins parts that lie close, without letting two groups hear the same sound", () => {
    const groups = groupParts([
      { end: 2, start: 1 },
      { end: 6, start: 5 },
      { end: 41, start: 40 },
    ]);
    expect(groups.map(({ parts }) => parts.length)).toEqual([2, 1]);
    expect(groups[0]?.span).toEqual({ end: 6.3, start: 0.7 });
  });
});

describe("toSentences", () => {
  it("starts a new one after a pause or the end of a sentence", () => {
    const words = [word(0, "Yes."), word(0.3, "I"), word(0.6, "do"), word(2, "Good")];
    expect(toSentences(words, "en").map((sentence) => sentence.words.length)).toEqual([1, 2, 1]);
  });
});

describe("transcribe with many languages", () => {
  const many = ["fa", "en", "es", "de", "zh"] as const;

  it("takes the guess when it is not sure, and does not try them all", async () => {
    const tried: Language[] = [];
    await transcribe(engine(0.1, tried), read, 20 * SAMPLE_RATE, many);
    expect(tried).toEqual(["fa"]);
  });

  it("takes the guess when a language has no spaces between words", async () => {
    const tried: Language[] = [];
    await transcribe(engine(0.1, tried), read, 20 * SAMPLE_RATE, ["fa", "zh"]);
    expect(tried).toEqual(["fa"]);
  });

  it("tries only the first ones when detection heard none of them", async () => {
    const tried: Language[] = [];
    await transcribe(engine(0.1, tried), read, 20 * SAMPLE_RATE, ["en", "es", "de", "zh"]);
    expect(tried).toEqual(["en", "es", "de"]);
  });
});
