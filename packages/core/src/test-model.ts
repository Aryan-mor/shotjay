import { createHash } from "node:crypto";
import { VECTOR_LENGTH } from "@packages/db/moments/vector-schema";
import type { Language } from "@packages/db/speech/speech-schema";
import { readSquare, readSquares } from "@packages/media/picture/read-squares";
import type { Fetch } from "@packages/vision/model/download-file";
import { normalize, pack } from "@packages/vision/vectors/vectors";
import {
  EMBED_PHOTO,
  EMBED_PICTURES,
  EMBED_TEXTS,
  TRANSCRIBE,
  type Reply,
  type Request,
} from "./indexing/tasks";

const CONTENT = "a model for tests";

export const TEST_MODEL_FILE = {
  content: CONTENT,
  name: "model",
  sha256: createHash("sha256").update(CONTENT).digest("hex"),
  size: CONTENT.length,
  url: "https://example.com/model",
};

export const testFetch: Fetch = () => Promise.resolve(new Response(CONTENT));

const COLORS = ["red", "green", "blue"];

const vectorOf = (values: readonly number[]) => {
  const vector = new Float32Array(VECTOR_LENGTH);
  vector.set(values);
  return pack(normalize(vector));
};

/** Every other text means something that no picture shows. */
const vectorOfText = (text: string) =>
  vectorOf(COLORS.includes(text) ? COLORS.map((color) => Number(color === text)) : [0, 0, 0, 1]);

/** Knows three colors, which is enough to see that the right picture is found. */
const vectorsOf = async ({ input, name }: Request) => {
  if (name === EMBED_TEXTS.name) {
    return EMBED_TEXTS.input.parse(input).texts.map(vectorOfText);
  }
  if (name === EMBED_PHOTO.name) {
    return vectorOf([...(await readSquare(EMBED_PHOTO.input.parse(input).file, 1))]);
  }
  const pixels = await readSquares(EMBED_PICTURES.input.parse(input).pictures, 1);
  return Array.from({ length: pixels.length / COLORS.length }, (_, index) =>
    vectorOf([...pixels.subarray(index * COLORS.length, (index + 1) * COLORS.length)]),
  );
};

const SENTENCE = ["till", "death", "do", "us", "part"];

/** What is heard in the languages that are written in other ways. */
const SENTENCES: Partial<Record<Language, readonly string[]>> = {
  hi: ["मुझे", "कुत्ते", "पसंद", "हैं"],
  th: ["ผม", "รัก", "หมา"],
  zh: ["我", "们", "喜", "欢", "小", "狗"],
};

const wordsFrom = (texts: readonly string[], from: number) =>
  texts.map((text, index) => ({
    end: from + index * 0.1 + 0.05,
    start: from + index * 0.1,
    text,
  }));

/** Hears the same sentence in every file. In a chosen stretch it hears the language. */
const sentencesOf = ({ input }: Request) => {
  const { languages, span } = TRANSCRIBE.input.parse(input);
  const [language = "fa"] = languages;
  const texts = span ? [language, "again"] : (SENTENCES[language] ?? SENTENCE);
  return [{ language, words: wordsFrom(texts, span?.start ?? 0.1) }];
};

/** Answers in the place of the real model, which is too large for a test. Undefined for other tasks. */
export const runTestModel = (request: Request, isBroken: boolean): Promise<Reply> | undefined => {
  if (request.name === TRANSCRIBE.name) {
    return Promise.resolve({ id: request.id, ok: true, value: sentencesOf(request) });
  }
  if (![EMBED_TEXTS.name, EMBED_PICTURES.name, EMBED_PHOTO.name].includes(request.name)) {
    return undefined;
  }
  if (isBroken) {
    const problem = "The search model could not be used.";
    return Promise.resolve({ blocks: "model", id: request.id, ok: false, problem });
  }
  return vectorsOf(request).then((value) => ({ id: request.id, ok: true, value }));
};
