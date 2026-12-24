import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Milliseconds } from "@packages/db/files/file-schema";
import { colorFilter } from "../color/color-filter";
import type { Clip } from "../picture/clip";
import { fit } from "../picture/fit";
import { everyFew } from "../picture/frame-choice";
import { createFrameReader } from "../picture/frame-reader";
import { createTimeReader, TELL_TIMES } from "../picture/frame-times";
import { tableFolderOf, withWorkFolder } from "../picture/work-folder";
import { streamTool, toolInput } from "../run-tool";
import { loudnessOf, SOUND_ARGS } from "./loudness";
import type { Measured, MeasureInput } from "./measure-schema";
import { movementBetween, outlineOf, type Outline, type Shift } from "./movement";
import { measurePicture, type PictureMeasures } from "./picture-measures";
import { scoreMoment, type Look } from "./score-moment";

/** All clips are measured at the same size, so that they can be compared. */
export const MEASURE_SIZE = 640;
/** About five looks a second. */
const GAP = 0.19;

interface Seen extends PictureMeasures {
  movement: Shift;
}

const NO_MOVEMENT: Shift = { down: 0, right: 0 };

/** The shake and flicker of a look come from comparing it with its neighbors. */
const toLooks = (seen: readonly Seen[], times: readonly Milliseconds[]): Look[] =>
  seen.flatMap(({ detail, light, movement }, index) => {
    const at = times[index];
    const before = seen[index - 1];
    const after = seen[index + 1];
    if (at === undefined) {
      return [];
    }
    const lastMovement = index > 1 && before ? before.movement : movement;
    return [
      {
        at,
        detail,
        flicker: before && after ? Math.abs(before.light - 2 * light + after.light) / 2 : 0,
        light,
        shake: Math.hypot(movement.down - lastMovement.down, movement.right - lastMovement.right),
      },
    ];
  });

interface LookOptions {
  folder: string;
  /** Where to save the sound, if the clip has any. */
  soundFile: string | undefined;
  tableFolder: string;
}

/** Looks at a clip about five times a second. */
export const readLooks = async (
  { file, profile, ...size }: Omit<Clip, "duration">,
  { folder, soundFile, tableFolder }: LookOptions,
): Promise<Look[]> => {
  const { height, width } = fit(size, MEASURE_SIZE);
  const colors = await colorFilter({ profile, size: `${width}:${height}`, tableFolder });
  const { filter, input } = everyFew(GAP);
  const seen: Seen[] = [];
  const { onMessage, times } = createTimeReader();
  let last: Outline | undefined;
  const sound = soundFile ? ["-map", "0:a:0", ...SOUND_ARGS, path.join(folder, soundFile)] : [];
  await streamTool(
    [
      ...["-hide_banner", "-nostats", ...input, "-i", toolInput(file), "-map", "0:V:0"],
      ...["-vf", `${filter},${colors},${TELL_TIMES},format=gray`, "-fps_mode", "passthrough"],
      ...["-f", "rawvideo", "-", ...sound],
    ],
    {
      folder: tableFolder,
      onData: createFrameReader(width * height, (gray) => {
        const outline = outlineOf(gray, width, height);
        const movement = last ? movementBetween(last, outline) : NO_MOVEMENT;
        seen.push({ ...measurePicture(gray, width, height), movement });
        last = outline;
      }),
      onMessage,
    },
  );
  return toLooks(seen, times);
};

/** Finds the best seconds and the quality of every moment of a clip. */
export const measureVideo = ({
  cache,
  hasSound,
  moments,
  ...clip
}: MeasureInput): Promise<Measured> =>
  withWorkFolder(cache, async (folder) => {
    const soundFile = hasSound ? "sound.raw" : undefined;
    const looks = await readLooks(clip, { folder, soundFile, tableFolder: tableFolderOf(cache) });
    const sound = soundFile ? await readFile(path.join(folder, soundFile)) : undefined;
    return moments.map(({ end, id, start }) => ({
      id,
      scores: scoreMoment({ end, start }, looks, sound ? loudnessOf(sound, start, end) : null),
    }));
  });
