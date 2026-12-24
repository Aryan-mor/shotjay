import { rename } from "node:fs/promises";
import path from "node:path";
import { colorFilter } from "../color/color-filter";
import { fit } from "../picture/fit";
import { tableFolderOf, withWorkFolder } from "../picture/work-folder";
import { runTool, toolInput } from "../run-tool";
import { smallerJpeg } from "../split/split-photo";
import type { PreviewInput } from "./preview-schema";

/** The longer side of a preview. */
const VIDEO_SIZE = 960;
const PHOTO_SIZE = 1600;

const seconds = (milliseconds: number): string => (milliseconds / 1000).toFixed(3);

const videoArgs = async ({
  cache,
  end,
  file,
  hasSound,
  profile,
  start,
  ...size
}: PreviewInput): Promise<string[]> => {
  const { height, width } = fit(size, VIDEO_SIZE);
  const tableFolder = tableFolderOf(cache);
  const colors = await colorFilter({ profile, size: `${width}:${height}`, tableFolder });
  const range = `scale=out_range=limited:out_color_matrix=bt709,format=yuv420p,fps=min(source_fps\\,30)`;
  const sound = hasSound ? ["-map", "0:a:0", "-c:a", "aac", "-ac", "2", "-b:a", "128k"] : [];
  return [
    ...["-ss", seconds(start), "-t", seconds(end - start), "-i", toolInput(file)],
    ...["-map", "0:V:0", "-vf", `${colors},${range}`, "-colorspace", "bt709", "-c:v", "libx264"],
    ...["-preset", "veryfast", "-crf", "23", ...sound, "-movflags", "+faststart"],
  ];
};

const photoArgs = (photo: PreviewInput): string[] => {
  const { height, width } = fit(photo, Math.min(PHOTO_SIZE, Math.max(photo.height, photo.width)));
  return [
    ...[...smallerJpeg(photo, PHOTO_SIZE), "-i", toolInput(photo.file), "-frames:v", "1"],
    ...["-vf", `scale=${width}:${height}:out_range=full,format=yuvj420p`],
    ...["-c:v", "mjpeg", "-q:v", "3", "-update", "1"],
  ];
};

/** Makes a file that the app can show, because browsers cannot play what most cameras write. */
export const makePreview = (input: PreviewInput): Promise<void> =>
  withWorkFolder(input.cache, async (folder) => {
    const name = path.basename(input.target);
    const args = input.kind === "video" ? await videoArgs(input) : photoArgs(input);
    const output = path.join(folder, name);
    await runTool("ffmpeg", ["-v", "error", ...args, output], {
      folder: tableFolderOf(input.cache),
    });
    await rename(path.join(folder, name), input.target);
  });
