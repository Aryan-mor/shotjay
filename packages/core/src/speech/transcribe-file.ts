import { randomUUID } from "node:crypto";
import { mkdir, rm } from "node:fs/promises";
import path from "node:path";
import type { Language, Sentence } from "@packages/db/speech/speech-schema";
import { openSound, writeSound } from "@packages/media/sound/sound-file";
import { openEngine } from "@packages/speech/engine";
import { SAMPLE_RATE, type Span } from "@packages/speech/sound";
import { transcribe, transcribeSpan, type SpeechEngine } from "@packages/speech/transcribe";
import { ModelError } from "@packages/vision/encode/model";

interface Request {
  file: string;
  languages: readonly Language[];
  /** The folder with the speech model. */
  model: string;
  /** Only this stretch, in the first of the languages. */
  span?: Span | undefined;
  wasm: string;
  /** Where the sound can be kept while it is heard. */
  work: string;
}

/** Loading the models takes a moment, so the process keeps them. */
const engines = new Map<string, Promise<SpeechEngine>>();

const loadEngine = async (model: string, wasm: string): Promise<SpeechEngine> => {
  const engine = engines.get(model) ?? openEngine({ model, wasm });
  engines.set(model, engine);
  try {
    return await engine;
  } catch (error) {
    engines.delete(model);
    throw new ModelError(error, "speech model");
  }
};

export const transcribeFile = async ({
  file,
  languages,
  model,
  span,
  wasm,
  work,
}: Request): Promise<Sentence[]> => {
  const engine = await loadEngine(model, wasm);
  await mkdir(work, { recursive: true });
  const target = path.join(work, `${randomUUID()}.s16`);
  try {
    await writeSound(file, target, SAMPLE_RATE);
    const sound = await openSound(target);
    try {
      const [language] = languages;
      return span && language
        ? await transcribeSpan(engine, sound.read, span, language)
        : await transcribe(engine, sound.read, sound.samples, languages);
    } finally {
      await sound.close();
    }
  } finally {
    await rm(target, { force: true });
  }
};
