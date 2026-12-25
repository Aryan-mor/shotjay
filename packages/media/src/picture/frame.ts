import { mkdir, rename } from "node:fs/promises";
import path from "node:path";
import type { ColorProfile } from "@packages/db/files/color-profile";
import { colorFilter } from "../color/color-filter";
import { runTool, toolInput } from "../run-tool";
import { smallerJpeg } from "../split/split-photo";
import { fit } from "./fit";

/** The longest side of a frame in which faces are searched. */
const LONGEST_SIDE = 1920;

interface FrameParts {
  file: string;
  height: number;
  profile: ColorProfile;
  /** Where the color tables for ffmpeg are kept. */
  tableFolder: string;
  width: number;
  /** In milliseconds. Not given for a photo. */
  at?: number | undefined;
}

/** One picture of a file in normal colors, as red, green and blue bytes. A small one stays small. */
export const readFrame = async ({ at, file, height, profile, tableFolder, width }: FrameParts) => {
  const size = fit({ height, width }, Math.min(LONGEST_SIDE, Math.max(height, width)));
  const filter = await colorFilter({ profile, size: `${size.width}:${size.height}`, tableFolder });
  const where =
    at === undefined
      ? smallerJpeg({ file, height, width }, LONGEST_SIDE)
      : ["-ss", String(at / 1000)];
  const data = await runTool(
    "ffmpeg",
    [
      ...["-v", "error", ...where, "-i", toolInput(file), "-frames:v", "1"],
      ...["-vf", filter, "-pix_fmt", "rgb24", "-f", "rawvideo", "-"],
    ],
    { folder: tableFolder },
  );
  if (data.length !== size.width * size.height * 3) {
    throw new Error("No picture could be read at this place of the file");
  }
  return { data, ...size };
};

interface Picture {
  /** Red, green and blue bytes. */
  data: Uint8Array;
  /** The name of the JPEG, without a folder. */
  name: string;
}

/** Saves pictures of one size as JPEGs, with one run of ffmpeg for all of them. */
export const saveJpegs = async (
  pictures: readonly Picture[],
  { folder, height, width }: { folder: string; height: number; width: number },
): Promise<void> => {
  if (pictures.length === 0) {
    return;
  }
  await mkdir(folder, { recursive: true });
  // ffmpeg can only number the files. Numbered ones that stay after a stop are cleaned away.
  await runTool(
    "ffmpeg",
    [
      ...["-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", `${width}x${height}`],
      ...["-i", "-", "-q:v", "4", "-y", "new-%d.jpg"],
    ],
    { folder, input: Buffer.concat(pictures.map(({ data }) => data)) },
  );
  for (const [index, { name }] of pictures.entries()) {
    await rename(path.join(folder, `new-${index + 1}.jpg`), path.join(folder, name));
  }
};
