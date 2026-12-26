import { writeFile } from "node:fs/promises";
import path from "node:path";
import { colorFilter, VIDEO_RANGE } from "../color/color-filter";
import { tableFolderOf } from "../picture/work-folder";
import { streamTool, toolInput, toSeconds } from "../run-tool";
import { rateParts } from "./frame-rate";
import type { JoinInput, ShotInput } from "./render-schema";

const WIDTH = 1920;
const HEIGHT = 1080;
const SOUND_RATE = 48_000;
const LIST_FILE = "shots.txt";

/** Rendering takes long, so ffmpeg is only stopped when it says nothing about its progress. */
const render = (args: readonly string[], folder: string): Promise<void> =>
  streamTool(["-v", "error", "-progress", "pipe:1", ...args], {
    folder,
    onData: () => undefined,
    onMessage: () => false,
  });

/** Black bars keep the shape of a picture that is not as wide as the video. */
const pictureFilter = async ({ cache, profile, rate }: ShotInput): Promise<string> => {
  const size = `${WIDTH}:${HEIGHT}:force_original_aspect_ratio=decrease:force_divisible_by=2`;
  return [
    await colorFilter({ profile, size, tableFolder: tableFolderOf(cache) }),
    VIDEO_RANGE,
    `pad=${WIDTH}:${HEIGHT}:(ow-iw)/2:(oh-ih)/2`,
    "setsar=1",
    // Without "pass", a rate below 12.5 drops the only frame of a photo.
    `fps=${rate}:eof_action=pass`,
    // Holds the last frame, and a photo, until the shot is long enough.
    "tpad=stop=-1:stop_mode=clone",
    "setparams=range=limited:color_primaries=bt709:color_trc=bt709:colorspace=bt709",
  ].join(",");
};

/** One stretch of a reel in the form of the video. The sound stays uncompressed until the end. */
export const renderShot = async (shot: ShotInput): Promise<void> => {
  const { cache, file, frames, hasSound, kind, rate, start, target } = shot;
  const { frames: perSecond, per } = rateParts(rate);
  const isVideo = kind === "video";
  const silence = ["-f", "lavfi", "-i", `anullsrc=r=${SOUND_RATE}:cl=stereo`];
  const args = [
    ...[...(isVideo ? ["-ss", toSeconds(start)] : []), "-i", toolInput(file)],
    ...(isVideo && hasSound ? [] : silence),
    // A photo is left to ffmpeg, as in its preview: the first stream of a HEIC is only a tile of it.
    ...(isVideo ? ["-map", "0:V:0", "-map", hasSound ? "0:a:0" : "1:a"] : []),
    ...["-vf", await pictureFilter(shot), "-c:v", "libx264", "-preset", "fast", "-crf", "20"],
    ...["-af", "apad", "-c:a", "pcm_s16le", "-ar", String(SOUND_RATE), "-ac", "2"],
    ...["-frames:v", String(frames), "-t", ((frames * per) / perSecond).toFixed(6), target],
  ];
  await render(args, tableFolderOf(cache));
};

/** Puts the shots one after another. Their pictures are copied, not made again. */
export const joinShots = async ({ folder, shots, target }: JoinInput): Promise<void> => {
  await writeFile(path.join(folder, LIST_FILE), shots.map((name) => `file '${name}'\n`).join(""));
  const args = [
    ...["-f", "concat", "-i", LIST_FILE, "-c:v", "copy", "-c:a", "aac", "-b:a", "192k"],
    ...["-movflags", "+faststart", target],
  ];
  await render(args, folder);
};
