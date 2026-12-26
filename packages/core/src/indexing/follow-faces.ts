import type { z } from "zod";
import { colorFilter } from "@packages/media/color/color-filter";
import { fit } from "@packages/media/picture/fit";
import { runTool, toolInput } from "@packages/media/run-tool";
import { smallerJpeg } from "@packages/media/split/split-photo";
import type { FoundFace } from "@packages/vision/faces/find-faces";
import { dot } from "@packages/vision/vectors/vectors";
import { numbersOf } from "../faces/face-numbers";
import { finderOf } from "./face-finder";
import type { FOLLOW_FACES } from "./tasks";

type Input = z.output<typeof FOLLOW_FACES.input>;
type Samples = z.output<typeof FOLLOW_FACES.output>;
type SeenFace = Samples[number]["faces"][number];

/** The longest side of a picture in which faces are searched. */
const LONGEST_SIDE = 1920;
/** Pictures a second. The camera moves smoothly between them. */
const RATE = 6;
/** So many pictures are in memory at once. */
const PICTURES_AT_ONCE = 8;
/** The mean of the best few, because one picture of a person can look like somebody else. */
const BEST_FEW = 5;

const mean = (values: readonly number[]): number =>
  values.reduce((sum, value) => sum + value, 0) / Math.max(values.length, 1);

const likenessTo = (vector: Float32Array, known: readonly Float32Array[]): number =>
  mean(
    known
      .map((one) => dot(one, vector))
      .toSorted((one, other) => other - one)
      .slice(0, BEST_FEW),
  );

const readPictures = async (input: Input, first: number, count: number) => {
  const { file, height, kind, profile, start, tableFolder, width } = input;
  const size = fit({ height, width }, Math.min(LONGEST_SIDE, Math.max(height, width)));
  const colors = await colorFilter({
    profile,
    size: `${size.width}:${size.height}`,
    tableFolder,
  });
  const isVideo = kind === "video";
  const where = isVideo
    ? ["-ss", (start + first / RATE).toFixed(3)]
    : smallerJpeg({ file, height, width }, LONGEST_SIDE);
  const data = await runTool(
    "ffmpeg",
    [
      ...["-v", "error", ...where, "-i", toolInput(file), "-map", isVideo ? "0:V:0" : "0:v:0"],
      ...["-vf", `${isVideo ? `fps=${RATE}:start_time=0,` : ""}${colors}`],
      ...["-frames:v", String(count), "-pix_fmt", "rgb24", "-f", "rawvideo", "-"],
    ],
    { folder: tableFolder },
  );
  const bytes = size.width * size.height * 3;
  return Array.from({ length: Math.floor(data.length / bytes) }, (_, index) => ({
    data: data.subarray(index * bytes, (index + 1) * bytes),
    ...size,
  }));
};

/** Where faces are in a stretch, and whom they look like. Nothing of it is saved in the library. */
export const followFacesIn = async (input: Input): Promise<Samples> => {
  const find = finderOf(input.model);
  const people = input.people.map(({ id, vectors }) => ({ id, known: vectors.map(numbersOf) }));
  const count = input.kind === "video" ? Math.max(Math.ceil(input.seconds * RATE), 1) : 1;
  const samples: Samples = [];

  const toSeen = (
    { box, vector }: FoundFace,
    size: { height: number; width: number },
  ): SeenFace => ({
    height: box.height / size.height,
    likeness: Object.fromEntries(people.map(({ id, known }) => [id, likenessTo(vector, known)])),
    x: (box.x + box.width / 2) / size.width,
    y: (box.y + box.height / 2) / size.height,
  });

  for (let first = 0; first < count; first += PICTURES_AT_ONCE) {
    const pictures = await readPictures(input, first, Math.min(PICTURES_AT_ONCE, count - first));
    for (const [index, picture] of pictures.entries()) {
      const faces = await find(picture);
      samples.push({
        at: (first + index) / RATE,
        faces: faces.map((face) => toSeen(face, picture)),
      });
    }
  }
  return samples;
};
