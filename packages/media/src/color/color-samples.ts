import type { ColorProfile } from "@packages/db/files/color-profile";
import type { Milliseconds } from "@packages/db/files/file-schema";
import { runTool, toolInput } from "../run-tool";
import { colorFilter } from "./color-filter";
import type { ColorSamples } from "./color-samples-schema";

interface Clip {
  duration: Milliseconds | null;
  file: string;
}

const SAMPLE_SIZE = "480:-2";

/** Takes the frame in the middle of the clip. The table is found by name, inside `tableFolder`. */
const makeSample = async (
  { duration, file }: Clip,
  profile: ColorProfile,
  tableFolder: string,
): Promise<string> => {
  const colors = await colorFilter({ profile, size: SAMPLE_SIZE, tableFolder });
  const filter = `${colors},format=yuvj420p`;
  const middle = (duration ?? 0) / 2000;
  const picture = await runTool(
    "ffmpeg",
    [
      ...["-v", "error", "-ss", middle.toFixed(3), "-i", toolInput(file)],
      ...["-frames:v", "1", "-vf", filter, "-c:v", "mjpeg", "-q:v", "4", "-f", "image2pipe", "-"],
    ],
    { folder: tableFolder },
  );
  return `data:image/jpeg;base64,${picture.toString("base64")}`;
};

/** Shows how a clip looks with each profile, so that a person can see which one is right. */
export const makeColorSamples = async (clip: Clip, tableFolder: string): Promise<ColorSamples> => {
  const [djiFlat, normal, sLog3] = await Promise.all([
    makeSample(clip, "dji-flat", tableFolder),
    makeSample(clip, "normal", tableFolder),
    makeSample(clip, "s-log3", tableFolder),
  ]);
  return { "dji-flat": djiFlat, normal, "s-log3": sLog3 };
};
