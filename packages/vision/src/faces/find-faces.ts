import { createSession, loadRuntime, ModelError, type Provider } from "../encode/model";
import { decodeGrid, STRIDES } from "./decode-detections";
import type { Detection, Picture } from "./face";
import { faceSharpness, faceTurn } from "./face-measures";
import { enlarge, mergeDetections } from "./merge-detections";
import { shrinkPicture } from "./shrink-picture";
import { FACE_SIZE, uprightFace } from "./upright-face";

const NAME = "face model";

/** The long side of the smaller copy, in which close-ups are found. */
const SMALL_SIDE = 640;

/** The detector reads pictures whose sides are multiples of this. */
const SIDE_STEP = 32;

/** Smaller faces say too little about who it is. */
const LEAST_SIDE = 32;

export interface FoundFace extends Detection {
  sharpness: number;
  turn: number;
  /** The level face, for its small picture. */
  upright: Picture;
  /** Who it is, as numbers of length one. */
  vector: Float32Array;
}

/** One plane for each color, in the order the model wants them. */
const planes = (
  { data, height, width }: Picture,
  size: { height: number; width: number },
  colors: readonly [number, number, number],
): Float32Array => {
  const input = new Float32Array(3 * size.width * size.height);
  for (const [plane, color] of colors.entries()) {
    const start = plane * size.width * size.height;
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        input[start + y * size.width + x] = data[(y * width + x) * 3 + color] ?? 0;
      }
    }
  }
  return input;
};

const numbers = (value: unknown): Float32Array => {
  if (value instanceof Float32Array) {
    return value;
  }
  throw new ModelError("It gave no numbers.", NAME);
};

export const createFaceFinder = (
  files: { detector: string; recognizer: string },
  providers: readonly [Provider, ...Provider[]],
) => {
  const detector = createSession(files.detector, providers, NAME);
  const recognizer = createSession(files.recognizer, providers, NAME);

  const detect = async (picture: Picture): Promise<Detection[]> => {
    const { Tensor } = await loadRuntime();
    const width = Math.ceil(picture.width / SIDE_STEP) * SIDE_STEP;
    const height = Math.ceil(picture.height / SIDE_STEP) * SIDE_STEP;
    // Blue first: YuNet was trained with the color order of OpenCV.
    const input = planes(picture, { height, width }, [2, 1, 0]);
    const outputs = await detector({
      input: new Tensor("float32", input, [1, 3, height, width]),
    });
    const read = (name: string): Float32Array => numbers(outputs[name]?.data);
    return STRIDES.flatMap((stride) =>
      decodeGrid(
        {
          boxes: read(`bbox_${stride}`),
          classes: read(`cls_${stride}`),
          objects: read(`obj_${stride}`),
          points: read(`kps_${stride}`),
          stride,
        },
        width,
      ),
    );
  };

  const vectorOf = async (upright: Picture): Promise<Float32Array> => {
    const { Tensor } = await loadRuntime();
    const size = { height: FACE_SIZE, width: FACE_SIZE };
    const input = planes(upright, size, [0, 1, 2]);
    const outputs = await recognizer({
      data: new Tensor("float32", input, [1, 3, FACE_SIZE, FACE_SIZE]),
    });
    const vector = numbers(outputs.fc1?.data);
    const length = Math.hypot(...vector);
    return vector.map((value) => value / length);
  };

  const detectAll = async (picture: Picture): Promise<Detection[]> => {
    const full = await detect(picture);
    const factor = Math.max(picture.width, picture.height) / SMALL_SIDE;
    if (factor <= 1) {
      return mergeDetections(full, []);
    }
    const small = await detect(shrinkPicture(picture, factor));
    return mergeDetections(
      full,
      small.map((face) => enlarge(face, factor)),
    );
  };

  return async (picture: Picture): Promise<FoundFace[]> => {
    const detections = await detectAll(picture);
    const faces: FoundFace[] = [];
    for (const face of detections) {
      if (Math.min(face.box.width, face.box.height) < LEAST_SIDE) {
        continue;
      }
      const upright = uprightFace(picture, face.landmarks);
      faces.push({
        ...face,
        sharpness: faceSharpness(upright),
        turn: faceTurn(face.landmarks),
        upright,
        vector: await vectorOf(upright),
      });
    }
    return faces;
  };
};
