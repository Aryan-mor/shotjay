import type { PackedVector } from "@packages/db/moments/vector-schema";
import { readSquare, readSquares } from "@packages/media/picture/read-squares";
import {
  createPictureEncoder,
  PICTURE_SIDE,
  type PictureEncoder,
} from "@packages/vision/encode/picture-encoder";
import { createTextEncoder, type TextEncoder } from "@packages/vision/encode/text-encoder";
import { pack } from "@packages/vision/vectors/vectors";

/** Opening a model takes seconds, so the process keeps it. */
const keep = <Encoder>(create: (model: string) => Encoder): ((model: string) => Encoder) => {
  const kept = new Map<string, Encoder>();
  return (model) => {
    const encoder = kept.get(model) ?? create(model);
    kept.set(model, encoder);
    return encoder;
  };
};

const pictureEncoder = keep<PictureEncoder>((model) => createPictureEncoder(model));
const textEncoder = keep<TextEncoder>(createTextEncoder);

/** A film of an hour has thousands of pictures, which would not fit into memory at once. */
const PICTURES_PER_READ = 128;

export const embedPictures = async (model: string, pictures: readonly string[]) => {
  const encode = pictureEncoder(model);
  const vectors: PackedVector[] = [];
  for (let start = 0; start < pictures.length; start += PICTURES_PER_READ) {
    const part = pictures.slice(start, start + PICTURES_PER_READ);
    vectors.push(...(await encode(await readSquares(part, PICTURE_SIDE))).map(pack));
  }
  return vectors;
};

/** A picture of the user, which is not part of the library. */
export const embedPhoto = async (model: string, file: string): Promise<PackedVector> => {
  const [vector] = await pictureEncoder(model)(await readSquare(file, PICTURE_SIDE));
  if (!vector) {
    throw new Error("This picture could not be read");
  }
  return pack(vector);
};

export const embedTexts = async (model: string, texts: readonly string[]) =>
  (await textEncoder(model)(texts)).map(pack);
