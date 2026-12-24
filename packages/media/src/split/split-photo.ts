import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { millisecondsSchema } from "@packages/db/files/file-schema";
import { pictureSetSchema } from "@packages/db/moments/moment-schema";
import { MEASURE_SIZE } from "../measure/measure-video";
import { measurePicture } from "../measure/picture-measures";
import { scoreMoment } from "../measure/score-moment";
import type { Clip } from "../picture/clip";
import { fit } from "../picture/fit";
import { runTool, toolInput } from "../run-tool";
import type { Split, SplitFolders } from "./split-schema";
import { THUMBNAIL_ARGS, THUMBNAIL_SIZE } from "./split-video";

type Photo = Pick<Clip, "file" | "height" | "width">;

const JPEG = /\.jpe?g$/i;
const MOST_HALVINGS = 3;

/** A large JPEG can be read at a half, a quarter or an eighth of its size, which is much quicker. */
export const smallerJpeg = ({ file, height, width }: Photo, wanted: number): string[] => {
  const halvings = Math.floor(Math.log2(Math.max(height, width) / wanted));
  const level = Math.min(Math.max(halvings, 0), MOST_HALVINGS);
  return JPEG.test(file) && level > 0 ? ["-lowres", String(level)] : [];
};

const START = millisecondsSchema.parse(0);

/** A photo is one moment without a length. */
export const splitPhoto = async (photo: Photo, { pictures }: SplitFolders): Promise<Split> => {
  const pictureSet = pictureSetSchema.parse(randomUUID());
  const target = path.join(pictures, pictureSet);
  await mkdir(target, { recursive: true });
  const { height, width } = fit(photo, MEASURE_SIZE);
  const small = fit(photo, THUMBNAIL_SIZE);
  const filter = [
    `[0:v:0]scale=${width}:${height}:out_range=full,format=yuvj420p,split[a][b]`,
    "[a]format=gray[gray]",
    `[b]scale=${small.width}:${small.height}[small]`,
  ].join(";");
  const gray = await runTool("ffmpeg", [
    ...["-v", "error", ...smallerJpeg(photo, MEASURE_SIZE), "-i", toolInput(photo.file)],
    ...["-filter_complex", filter, "-map", "[gray]", "-frames:v", "1", "-f", "rawvideo", "-"],
    ...["-map", "[small]", "-frames:v", "1", ...THUMBNAIL_ARGS],
    ...["-update", "1", path.join(target, `${START}.jpg`)],
  ]);
  const look = { ...measurePicture(gray, width, height), at: START, flicker: 0, shake: 0 };
  const range = { end: START, start: START };
  return {
    moments: [{ ...range, pictures: [START], scores: scoreMoment(range, [look], null) }],
    pictureSet,
  };
};
