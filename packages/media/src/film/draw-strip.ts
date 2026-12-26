import { colorFilter } from "../color/color-filter";
import { runTool, toolInput } from "../run-tool";
import { smallerJpeg } from "../split/split-photo";
import type { Strip } from "./film-schema";

const PICTURE = { height: 162, width: 288 };
const RATIO = PICTURE.width / PICTURE.height;
const PHOTO_WIDTH = 640;
/** Reading each picture on its own is quicker than decoding a long stretch. */
const LONG_STRETCH = 20;

const cropFilter = ({ crop, height, width }: Strip): string => {
  if (!crop) {
    return "";
  }
  const share = (crop.height * height * RATIO) / width;
  const left = Math.min(Math.max(crop.x - share / 2, 0), 1 - share);
  const top = Math.min(Math.max(crop.y - crop.height / 2, 0), 1 - crop.height);
  return `crop=iw*${share.toFixed(4)}:ih*${crop.height.toFixed(4)}:iw*${left.toFixed(4)}:ih*${top.toFixed(4)},`;
};

interface StripFilter {
  filter: string;
  input: string[];
}

const PAD = `pad=${PICTURE.width}:${PICTURE.height}:-1:-1,setsar=1`;

const photoFilter = (strip: Strip, look: string): StripFilter => ({
  filter: look,
  input: [...smallerJpeg(strip, PHOTO_WIDTH * 2), "-i", toolInput(strip.file)],
});

const shortFilter = ({ file, pictures, seconds, start }: Strip, look: string): StripFilter => {
  const step = seconds / pictures;
  // The last picture can be missing at the end of a file, so the one before it is held.
  const row = `tpad=stop=${pictures}:stop_mode=clone,tile=${pictures}x1`;
  return {
    filter: `fps=${(1 / step).toFixed(5)}:start_time=0:round=down,${look},${PAD},${row}`,
    input: [
      ...["-ss", (start + step / 2).toFixed(3), "-t", (seconds - step / 2).toFixed(3)],
      ...["-i", toolInput(file)],
    ],
  };
};

/** Jumps to each picture, because reading a long stretch from end to end takes too long. */
const longFilter = ({ file, pictures, seconds, start }: Strip, look: string): StripFilter => {
  const step = seconds / pictures;
  const times = Array.from({ length: pictures }, (_, index) => start + (index + 0.5) * step);
  const parts = times.map((_, index) => `[${index}:V:0]trim=end_frame=1,${look},${PAD}[p${index}]`);
  const names = times.map((_, index) => `[p${index}]`).join("");
  return {
    filter: `${parts.join(";")};${names}hstack=inputs=${pictures}`,
    input: times.flatMap((time) => ["-ss", time.toFixed(3), "-t", "1", "-i", toolInput(file)]),
  };
};

const filterFor = (strip: Strip, look: string): StripFilter => {
  if (strip.kind === "photo") {
    return photoFilter(strip, look);
  }
  return strip.seconds > LONG_STRETCH ? longFilter(strip, look) : shortFilter(strip, look);
};

/** Pictures from one stretch next to each other, so that somebody can see what happens in it. */
export const drawStrip = async (strip: Strip): Promise<string> => {
  const { kind, profile, tableFolder } = strip;
  const size =
    kind === "photo"
      ? `${PHOTO_WIDTH}:-2`
      : `${PICTURE.width}:${PICTURE.height}:force_original_aspect_ratio=decrease`;
  const look = `${cropFilter(strip)}${await colorFilter({ profile, size, tableFolder })}`;
  const { filter, input } = filterFor(strip, look);
  const jpeg = await runTool(
    "ffmpeg",
    [
      ...["-v", "error", ...input, "-filter_complex", filter, "-frames:v", "1"],
      ...["-c:v", "mjpeg", "-q:v", "5", "-pix_fmt", "yuvj420p", "-f", "image2pipe", "-"],
    ],
    { folder: tableFolder },
  );
  return jpeg.toString("base64");
};
