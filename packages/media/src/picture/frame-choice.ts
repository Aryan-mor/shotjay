import type { Milliseconds } from "@packages/db/files/file-schema";
import { runTool, streamTool, toolInput } from "../run-tool";
import { createTimeReader, TELL_TIMES, toMilliseconds } from "./frame-times";

/** Which pictures ffmpeg decodes, and which of them it hands on. */
export interface FrameChoice {
  filter: string;
  input: readonly string[];
}

/** Every camera in the test footage writes a key frame about every half second. */
const KEY_FRAMES: FrameChoice = { filter: "null", input: ["-skip_frame", "nokey"] };

/**
 * Pictures at least `gap` seconds apart. Leaves out pictures that no other picture needs, and uses
 * the graphics card if it can: that gives the same pictures, and drone clips take a third of the time.
 */
export const everyFew = (gap: number): FrameChoice => ({
  filter: `select='isnan(prev_selected_t)+gte(t-prev_selected_t,${gap})'`,
  input: ["-hwaccel", "auto", "-skip_frame", "noref"],
});

const EVERY_HALF_SECOND = everyFew(0.45);

const START_SECONDS = 8;
/** Longer than this between two key frames is too little to split a clip. */
const MAX_GAP = 2000;
const TOLERANCE = 15;

/** When the key frames of the first seconds are, according to the file. */
const listKeyTimes = async (file: string): Promise<Milliseconds[]> => {
  const output = await runTool("ffprobe", [
    ...["-v", "error", "-select_streams", "V:0", "-read_intervals", `%+${START_SECONDS}`],
    ...["-show_entries", "packet=pts_time,flags", "-of", "csv=p=0", toolInput(file)],
  ]);
  return output
    .toString("utf8")
    .split("\n")
    .map((line) => line.trim().split(","))
    .filter(([time, flags]) => flags?.startsWith("K") && Number.isFinite(Number(time)))
    .map(([time]) => toMilliseconds(Number(time)))
    .toSorted((one, other) => one - other);
};

/** When they are, according to the decoder. */
const listDecodedTimes = async (file: string, folder: string): Promise<Milliseconds[]> => {
  const { onMessage, times } = createTimeReader();
  await streamTool(
    [
      ...["-hide_banner", "-nostats", ...KEY_FRAMES.input, "-t", String(START_SECONDS)],
      ...["-i", toolInput(file), "-map", "0:V:0", "-vf", `scale=16:16,${TELL_TIMES}`],
      ...["-fps_mode", "passthrough", "-f", "null", "-"],
    ],
    {
      folder,
      onData: () => undefined,
      onMessage,
    },
  );
  return times;
};

/**
 * Key frames are by far the quickest, but not always right: ffmpeg returns those of some Sony clips
 * with 50 frames a second in the wrong order and with wrong times. The first seconds show it.
 */
export const chooseFrames = async (
  file: string,
  duration: Milliseconds,
  folder: string,
): Promise<FrameChoice> => {
  const [expected, decoded] = await Promise.all([
    listKeyTimes(file),
    listDecodedTimes(file, folder),
  ]);
  const start = Math.min(duration, START_SECONDS * 1000);
  const inStart = expected.filter((time) => time < start);
  const isRight =
    decoded.length > 0 &&
    decoded.every((time, index) => Math.abs(time - (expected[index] ?? -1000)) <= TOLERANCE);
  const isDense = [...inStart, start].every(
    (time, index) => time - (inStart[index - 1] ?? 0) <= MAX_GAP,
  );
  return isRight && isDense ? KEY_FRAMES : EVERY_HALF_SECOND;
};
