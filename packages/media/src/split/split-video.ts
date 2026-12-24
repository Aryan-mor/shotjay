import { randomUUID } from "node:crypto";
import { mkdir, rename } from "node:fs/promises";
import path from "node:path";
import { pictureSetSchema } from "@packages/db/moments/moment-schema";
import { colorFilter } from "../color/color-filter";
import type { Clip } from "../picture/clip";
import { fit } from "../picture/fit";
import { chooseFrames } from "../picture/frame-choice";
import { createFrameReader } from "../picture/frame-reader";
import { createTimeReader, TELL_TIMES } from "../picture/frame-times";
import { tableFolderOf, toolPattern, withWorkFolder } from "../picture/work-folder";
import { streamTool, toolInput } from "../run-tool";
import { pickPictures } from "./pick-pictures";
import {
  CONTENT_HEIGHT,
  CONTENT_SIZE,
  CONTENT_WIDTH,
  describePicture,
  type PictureContent,
} from "./picture-content";
import { splitIntoMoments, type KeyFrame } from "./split-into-moments";
import type { Split, SplitFolders } from "./split-schema";

/** The longer side of a thumbnail. */
export const THUMBNAIL_SIZE = 480;
export const THUMBNAIL_ARGS = ["-c:v", "mjpeg", "-q:v", "5", "-pix_fmt", "yuvj420p"];

const pictureName = (index: number): string => `${String(index + 1).padStart(8, "0")}.jpg`;

/** Reads the key frames once: small ones to compare, and larger ones as files in `folder`. */
export const readKeyFrames = async (
  { duration, file, profile, ...size }: Clip,
  folder: string,
  tableFolder: string,
): Promise<KeyFrame[]> => {
  const { height, width } = fit(size, THUMBNAIL_SIZE);
  const colors = await colorFilter({ profile, size: `${width}:${height}`, tableFolder });
  const choice = await chooseFrames(file, duration, tableFolder);
  const contents: PictureContent[] = [];
  const { onMessage, times } = createTimeReader();
  const small = `scale=${CONTENT_WIDTH}:${CONTENT_HEIGHT}:flags=area,format=rgb24`;
  await streamTool(
    [
      ...["-hide_banner", "-nostats", ...choice.input, "-i", toolInput(file), "-filter_complex"],
      `[0:V:0]${choice.filter},${colors},${TELL_TIMES},split[a][b];[a]${small}[small];[b]null[large]`,
      ...["-map", "[small]", "-fps_mode", "passthrough", "-f", "rawvideo", "-"],
      ...["-map", "[large]", "-fps_mode", "passthrough", ...THUMBNAIL_ARGS],
      ...["-f", "image2", toolPattern(folder, "%08d.jpg")],
    ],
    {
      folder: tableFolder,
      onData: createFrameReader(CONTENT_SIZE, (frame) => {
        contents.push(describePicture(frame));
      }),
      onMessage,
    },
  );
  if (contents.length === 0 || contents.length !== times.length) {
    throw new Error("No pictures could be read from this file. It may be damaged");
  }
  return contents.flatMap((content, index) => {
    const at = times[index];
    return at === undefined ? [] : [{ at, content }];
  });
};

/** Finds the moments of a video and saves up to three thumbnails for each. */
export const splitVideo = (clip: Clip, { cache, pictures }: SplitFolders): Promise<Split> =>
  withWorkFolder(cache, async (folder) => {
    const frames = await readKeyFrames(clip, folder, tableFolderOf(cache));
    const times = frames.map(({ at }) => at);
    const moments = splitIntoMoments(frames, clip.duration).map((stretch) => ({
      ...stretch,
      pictures: pickPictures(stretch, times),
    }));

    const pictureSet = pictureSetSchema.parse(randomUUID());
    const target = path.join(pictures, pictureSet);
    await mkdir(target, { recursive: true });
    const used = new Set(moments.flatMap((moment) => moment.pictures));
    for (const time of used) {
      await rename(
        path.join(folder, pictureName(times.indexOf(time))),
        path.join(target, `${time}.jpg`),
      );
    }
    return {
      moments: moments.map((moment) => ({ ...moment, scores: null })),
      pictureSet,
    };
  });
