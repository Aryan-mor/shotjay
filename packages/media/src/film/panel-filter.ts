import { FILM_RATE, type Speed } from "@packages/film/vocabulary";
import { colorFilter } from "../color/color-filter";
import { toolInput } from "../run-tool";
import { smallerJpeg } from "../split/split-photo";
import type { Panel } from "./film-schema";

/** ffmpeg reads a little more than needed, so that the last frame is surely there. */
const SPARE_SECONDS = 0.3;
/** No picture in between gets wider. */
const WIDEST = 4096;
/** A picture that is made smaller is kept a little larger until the end, so that it stays sharp. */
const SPARE_SIZE = 1.25;

interface Box {
  height: number;
  left: number;
  top: number;
  width: number;
}

interface Size {
  height: number;
  width: number;
}

const even = (value: number): number => Math.max(Math.round(value / 2) * 2, 2);

/** A value for each frame, as a tree of questions: ffmpeg cannot read a list. */
const frameTree = (values: readonly number[], offset = 0): string => {
  const [first = 0] = values;
  if (values.every((value) => value === first)) {
    return first.toFixed(2);
  }
  const middle = Math.floor(values.length / 2);
  return `if(lt(on-1,${offset + middle}),${frameTree(values.slice(0, middle), offset)},${frameTree(values.slice(middle), offset + middle)})`;
};

const widthsOf = ({ height, path, width }: Panel, ratio: number): number[] =>
  path.height.map((part) => (part * ratio * height) / width);

/** The smallest part of the source that holds everything the shot shows. */
const boxOf = (panel: Panel, ratio: number): Box => {
  const widths = widthsOf(panel, ratio);
  const { height, x, y } = panel.path;
  const left = Math.max(Math.min(...x.map((value, index) => value - (widths[index] ?? 0) / 2)), 0);
  const right = Math.min(Math.max(...x.map((value, index) => value + (widths[index] ?? 0) / 2)), 1);
  const top = Math.max(Math.min(...y.map((value, index) => value - (height[index] ?? 0) / 2)), 0);
  const bottom = Math.min(
    Math.max(...y.map((value, index) => value + (height[index] ?? 0) / 2)),
    1,
  );
  return { height: bottom - top, left, top, width: right - left };
};

const cropFilter = ({ height, left, top, width }: Box): string =>
  [
    `crop=w=2*floor(iw*${width.toFixed(5)}/2)`,
    `h=2*floor(ih*${height.toFixed(5)}/2)`,
    `x=iw*${left.toFixed(5)}`,
    `y=ih*${top.toFixed(5)}`,
  ].join(":");

/** Large enough that nothing is lost, and not larger. */
const workSize = (panel: Panel, box: Box, output: Size): Size => {
  const boxHeight = box.height * panel.height;
  const boxWidth = box.width * panel.width;
  const scale = output.height / (Math.min(...panel.path.height) * panel.height);
  const wanted = scale < 1 ? scale * SPARE_SIZE : scale;
  const most = Math.min(wanted, WIDEST / boxWidth);
  return { height: even(boxHeight * most), width: even(boxWidth * most) };
};

/** Moves and zooms by parts of a pixel, which the usual zoom filter of ffmpeg cannot. */
const cameraFilter = (panel: Panel, box: Box, work: Size, ratio: number): string => {
  const widths = widthsOf(panel, ratio);
  const { height, x, y } = panel.path;
  const toX = (value: number): number => ((value - box.left) / box.width) * work.width;
  const toY = (value: number): number => ((value - box.top) / box.height) * work.height;
  const left = frameTree(x.map((value, index) => toX(value - (widths[index] ?? 0) / 2)));
  const right = frameTree(x.map((value, index) => toX(value + (widths[index] ?? 0) / 2)));
  const top = frameTree(y.map((value, index) => toY(value - (height[index] ?? 0) / 2)));
  const bottom = frameTree(y.map((value, index) => toY(value + (height[index] ?? 0) / 2)));
  const corners = [
    `x0='${left}':y0='${top}':x1='${right}':y1='${top}'`,
    `x2='${left}':y2='${bottom}':x3='${right}':y3='${bottom}'`,
  ].join(":");
  return `perspective=${corners}:sense=source:interpolation=cubic:eval=frame`;
};

/** Where the source plays slower or faster, read from the times of the frames. */
const speedFilter = (times: readonly number[]): string => {
  const steps = times.slice(1).map((time, index) => (time - (times[index] ?? 0)) * FILM_RATE);
  const [first = 1] = steps;
  const final = steps.at(-1) ?? 1;
  const isEven = Math.abs(first - final) < 0.001;
  const turnIndex = steps.findIndex((step) => Math.abs(step - first) > 0.001);
  const turn = times[Math.max(turnIndex, 0)] ?? 0;
  const time = isEven
    ? `T/${first.toFixed(5)}`
    : `if(lt(T,${turn.toFixed(4)}),T/${first.toFixed(5)},${(turn / first).toFixed(4)}+(T-${turn.toFixed(4)})/${final.toFixed(5)})`;
  return `setpts=PTS-STARTPTS,setpts='(${time})/TB',fps=${FILM_RATE}:start_time=0`;
};

const HOLD = "tpad=stop=-1:stop_mode=clone";

const timeFilter = (panel: Panel, speed: Speed): string => {
  if (panel.kind === "photo" || speed === "freeze") {
    return `trim=end_frame=1,setpts=0,loop=loop=-1:size=1,setpts=N/${FILM_RATE}/TB,fps=${FILM_RATE}`;
  }
  return speed === "loop" ? "" : `${speedFilter(panel.times)},${HOLD}`;
};

/** Goes to the far end of the stretch and back, again and again. */
const loopFilter = (panel: Panel, label: string): string => {
  const half = Math.max(Math.round(Math.max(...panel.times) * FILM_RATE), 1);
  const base = `setpts=PTS-STARTPTS,fps=${FILM_RATE}:start_time=0,${HOLD},trim=end_frame=${half}`;
  return `${base},split[${label}f][${label}b];[${label}b]reverse[${label}r];[${label}f][${label}r]concat=n=2,loop=loop=-1:size=${2 * half},setpts=N/${FILM_RATE}/TB,`;
};

export const panelInput = (panel: Panel): string[] =>
  panel.kind === "photo"
    ? [...smallerJpeg(panel, WIDEST), "-i", toolInput(panel.file)]
    : [
        ...["-ss", panel.start.toFixed(3)],
        ...["-t", (Math.max(...panel.times) + SPARE_SECONDS).toFixed(3)],
        ...["-i", toolInput(panel.file)],
      ];

interface PanelParts {
  index: number;
  output: Size;
  panel: Panel;
  speed: Speed;
  tableFolder: string;
}

/** The pictures of one source: in time, followed by the camera and in normal colors. */
export const panelFilter = async ({
  index,
  output,
  panel,
  speed,
  tableFolder,
}: PanelParts): Promise<string> => {
  const ratio = output.width / output.height;
  const box = boxOf(panel, ratio);
  const work = workSize(panel, box, output);
  const size = `${work.width}:${work.height}:flags=lanczos`;
  const time = timeFilter(panel, speed);
  const isEnlarged = output.height > Math.min(...panel.path.height) * panel.height * 1.2;
  return [
    `[${index}:v:0]${time ? "" : loopFilter(panel, `p${index}`)}${[
      ...(time ? [time] : []),
      cropFilter(box),
      await colorFilter({ profile: panel.profile, size, tableFolder }),
      "format=gbrp",
      cameraFilter(panel, box, work, ratio),
      `scale=${output.width}:${output.height}:flags=area`,
      ...(isEnlarged ? ["unsharp=5:5:0.6:5:5:0"] : []),
      "format=gbrp,setsar=1",
    ].join(",")}[panel${index}]`,
  ].join("");
};

const SAMPLE_WIDTH = 96;
const SAMPLE_HEIGHT = 54;

/** Small pictures of the part that the shot shows, to see how dark it is. */
export const sampleFilter = async (
  panel: Panel,
  ratio: number,
  tableFolder: string,
): Promise<string> => {
  const colors = await colorFilter({
    profile: panel.profile,
    size: `${SAMPLE_WIDTH}:${SAMPLE_HEIGHT}`,
    tableFolder,
  });
  return `${panel.kind === "photo" ? "" : "fps=3,"}${cropFilter(boxOf(panel, ratio))},${colors},format=rgb24`;
};
