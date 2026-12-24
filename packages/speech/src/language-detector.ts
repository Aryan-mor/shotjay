import type { Language } from "@packages/db/speech/speech-schema";
import type { Guess } from "./transcribe";
import { bytesOf, openWasm } from "./wasm";

const LANGUAGE_SIZE = 32;

/** Picks the language of a sound among a few. It has its own memory, apart from recognition. */
export const createLanguageDetector = (
  code: Uint8Array<ArrayBuffer>,
  model: Uint8Array,
  voice: Uint8Array,
) => {
  const { lid, memory, put, putText, readText } = openWasm(code);
  const { alloc } = lid;
  const handle = lid.load(put(model, alloc), model.length);
  if (!handle || lid.setVoice(handle, put(voice, alloc), voice.length) !== 0) {
    throw new Error("The language of speech cannot be told with these files");
  }
  const language = alloc(LANGUAGE_SIZE);
  const probability = alloc(Float32Array.BYTES_PER_ELEMENT);

  return (sound: Float32Array, languages: readonly Language[]): Guess => {
    const data = bytesOf(sound);
    const audio = put(data, alloc);
    const list = languages.join(",");
    const candidates = putText(list, alloc);
    const found = lid.detect(
      handle,
      audio,
      sound.length,
      candidates,
      language,
      LANGUAGE_SIZE,
      probability,
    );
    lid.free(audio, data.length);
    lid.free(candidates, list.length + 1);
    if (found !== 1) {
      return { language: "", probability: 0 };
    }
    const value = new DataView(memory.buffer).getFloat32(probability, true);
    return { language: readText(language), probability: value };
  };
};
