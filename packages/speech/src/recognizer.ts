import { z } from "zod";
import { wordSchema, type Language, type Word } from "@packages/db/speech/speech-schema";
import { SAMPLE_RATE } from "./sound";
import { bytesOf, openWasm } from "./wasm";

const ERROR_SIZE = 512;
const BEAM = 4;
const PUSHED_AT_ONCE = SAMPLE_RATE * 5;
const wordsSchema = z.array(wordSchema);

/** Turns sound into words, in one given language. */
export const createRecognizer = (
  code: Uint8Array<ArrayBuffer>,
  model: Uint8Array,
  voice: Uint8Array,
) => {
  const { asr, put, putText, readText } = openWasm(code);
  const error = asr.alloc(ERROR_SIZE);
  const handle = asr.load(put(model), model.length, put(voice), voice.length, error, ERROR_SIZE);
  if (!handle) {
    throw new Error(readText(error));
  }

  return (sound: Float32Array, language: Language): Word[] => {
    const name = putText(language);
    const file = asr.newFile(handle, name, BEAM, error, ERROR_SIZE);
    asr.free(name, language.length + 1);
    if (!file) {
      throw new Error(readText(error));
    }
    const words: Word[] = [];
    const drain = (): void => {
      let next = asr.next(file);
      while (next) {
        words.push(...wordsSchema.parse(JSON.parse(readText(next))));
        next = asr.next(file);
      }
    };
    for (let start = 0; start < sound.length; start += PUSHED_AT_ONCE) {
      const part = bytesOf(sound.subarray(start, start + PUSHED_AT_ONCE));
      const pointer = put(part);
      asr.push(file, pointer, part.length / Float32Array.BYTES_PER_ELEMENT);
      asr.free(pointer, part.length);
      drain();
    }
    asr.finish(file);
    drain();
    asr.freeFile(file);
    return words;
  };
};
