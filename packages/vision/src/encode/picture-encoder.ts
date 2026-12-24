import path from "node:path";
import { PICTURE_MODEL } from "../model/model-files";
import { createModel, loadRuntime, type Provider } from "./model";
import { splitVectors } from "./split-vectors";

/** The model looks at squares of this many pixels. */
export const PICTURE_SIDE = 224;
const COLORS = 3;
const PIXELS = PICTURE_SIDE * PICTURE_SIDE;
export const PICTURE_BYTES = PIXELS * COLORS;

/** The name that the model gives to its input. */
const INPUT = "pixel_values";

/** More at once needs more memory and is not quicker. */
const BATCH = 16;

const HALF_WHITE = 127.5;

/** The model wants values from -1 to 1, first all red ones, then green, then blue. */
const toInput = (pictures: Uint8Array, count: number): Float32Array => {
  const input = new Float32Array(count * PICTURE_BYTES);
  for (let picture = 0; picture < count; picture += 1) {
    const start = picture * PICTURE_BYTES;
    for (let pixel = 0; pixel < PIXELS; pixel += 1) {
      for (let color = 0; color < COLORS; color += 1) {
        const value = pictures[start + pixel * COLORS + color] ?? 0;
        input[start + color * PIXELS + pixel] = value / HALF_WHITE - 1;
      }
    }
  }
  return input;
};

const PROVIDERS: readonly [Provider, ...Provider[]] =
  process.platform === "win32" ? ["dml", "cpu"] : ["cpu"];

export type PictureEncoder = (pictures: Uint8Array) => Promise<Float32Array[]>;

/** Turns pictures, given as RGB squares one after the other, into vectors. */
export const createPictureEncoder = (folder: string, providers = PROVIDERS): PictureEncoder => {
  const run = createModel(path.join(folder, PICTURE_MODEL.name), providers);

  const encodeBatch = async (pictures: Uint8Array): Promise<Float32Array[]> => {
    const { Tensor } = await loadRuntime();
    const count = pictures.length / PICTURE_BYTES;
    const shape = [count, COLORS, PICTURE_SIDE, PICTURE_SIDE];
    const input = new Tensor("float32", toInput(pictures, count), shape);
    return splitVectors(await run({ [INPUT]: input }));
  };

  return async (pictures) => {
    const vectors: Float32Array[] = [];
    for (let start = 0; start < pictures.length; start += BATCH * PICTURE_BYTES) {
      const batch = pictures.subarray(start, start + BATCH * PICTURE_BYTES);
      vectors.push(...(await encodeBatch(batch)));
    }
    return vectors;
  };
};
