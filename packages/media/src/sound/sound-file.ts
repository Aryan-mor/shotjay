import { open } from "node:fs/promises";
import path from "node:path";
import { readPart } from "../read-part";
import { streamTool, toolInput } from "../run-tool";

/** Signed 16 bit, so that an hour takes half the space of floats. */
const BYTES_PER_SAMPLE = 2;
const FULL_SCALE = 32_768;

/** Writes the sound of a file as mono samples into a file of its own. */
export const writeSound = (file: string, target: string, rate: number): Promise<void> =>
  streamTool(
    [
      ["-v", "error", "-nostats", "-progress", "pipe:1", "-i", toolInput(file)],
      ["-map", "a:0", "-ac", "1", "-ar", String(rate), "-f", "s16le", "-y", toolInput(target)],
    ].flat(),
    { folder: path.dirname(target), onData: () => undefined, onMessage: () => false },
  );

/** Reads such a file in parts, so that a film of an hour never is in memory at once. */
export const openSound = async (file: string) => {
  const handle = await open(file);
  const samples = Math.floor((await handle.stat()).size / BYTES_PER_SAMPLE);
  return {
    close: (): Promise<void> => handle.close(),
    /** The samples from `start` up to `end`, from -1 to 1. */
    read: async (start: number, end: number): Promise<Float32Array> => {
      const length = Math.max(Math.min(end, samples) - start, 0);
      const part = await readPart(handle, start * BYTES_PER_SAMPLE, length * BYTES_PER_SAMPLE);
      return Float32Array.from(
        { length: Math.floor(part.length / BYTES_PER_SAMPLE) },
        (_, index) => part.readInt16LE(index * BYTES_PER_SAMPLE) / FULL_SCALE,
      );
    },
    samples,
  };
};
