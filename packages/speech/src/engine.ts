import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { ModelError } from "@packages/vision/encode/model";
import type { ModelFile } from "@packages/vision/model/model-files";
import { createLanguageDetector } from "./language-detector";
import { LANGUAGE_FILE, recognizerFile, VOICE_FILE } from "./model-files";
import { createRecognizer } from "./recognizer";
import type { SpeechEngine } from "./transcribe";
import { createVoiceFinder } from "./voice";

interface EnginePlaces {
  /** The folder with the downloaded files. */
  model: string;
  /** `tinyasr.wasm`, which is part of the app. */
  wasm: string;
}

/** A recognizer takes about 50 MB, so only those of the last languages stay loaded. */
const KEPT_RECOGNIZERS = 3;

type Recognize = SpeechEngine["recognize"];

const keepRecognizers = (load: (file: string) => Recognize): Recognize => {
  const loaded = new Map<string, Recognize>();
  return (sound, language) => {
    const { name } = recognizerFile(language);
    let recognize = loaded.get(name);
    try {
      recognize ??= load(name);
    } catch (error) {
      // The file is here but cannot be used, so the whole model has to be checked again.
      throw new ModelError(error, "speech model");
    }
    loaded.delete(name);
    loaded.set(name, recognize);
    const [oldest] = loaded.keys();
    if (loaded.size > KEPT_RECOGNIZERS && oldest !== undefined) {
      loaded.delete(oldest);
    }
    return recognize(sound, language);
  };
};

/** Loads everything that is needed to hear speech. */
export const openEngine = async ({ model, wasm }: EnginePlaces): Promise<SpeechEngine> => {
  const unpack = async ({ name }: ModelFile): Promise<Uint8Array> =>
    gunzipSync(await readFile(path.join(model, name)));
  const [code, language, voice] = await Promise.all([
    readFile(wasm),
    unpack(LANGUAGE_FILE),
    unpack(VOICE_FILE),
  ]);
  return {
    detect: createLanguageDetector(code, language, voice),
    findSpeech: await createVoiceFinder(voice),
    recognize: keepRecognizers((name) =>
      createRecognizer(code, gunzipSync(readFileSync(path.join(model, name))), voice),
    ),
  };
};
