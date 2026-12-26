import { randomUUID } from "node:crypto";
import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { FILM_RATE, type Look, type Transition } from "@packages/film/vocabulary";
import { VIDEO_RANGE } from "../color/color-filter";
import { tableFolderOf, withWorkFolder } from "../picture/work-folder";
import { runTool, streamTool, toolInput } from "../run-tool";
import { DISSOLVE_FRAMES, type FilmShot } from "./film-schema";
import { lookTable, measureLevels, type Levels } from "./look-table";
import { panelFilter, panelInput, sampleFilter } from "./panel-filter";

const CINEMA = 2.39;
const GRAIN: Partial<Record<Look, number>> = { "night-vision": 12, noir: 8, "old-film": 16 };
const USUAL_GRAIN = 4;
const LINE_BETWEEN = 180;

const FLASH_FRAMES = 6;
const WHIP_FRAMES = 6;
const LEAK_SECONDS = 1.1;
const FADE_SECONDS = 0.7;
const IRIS_SECONDS = 0.8;

/** Rendering takes long, so ffmpeg is only stopped when it says nothing about its progress. */
const render = (args: readonly string[], folder: string): Promise<void> =>
  streamTool(["-v", "error", "-nostats", "-progress", "pipe:1", ...args], {
    folder,
    onData: () => undefined,
    onMessage: () => false,
  });

const measureShot = async ({ cache, panels }: FilmShot, ratio: number): Promise<Levels> => {
  const tableFolder = tableFolderOf(cache);
  const samples: Buffer[] = [];
  for (const panel of panels) {
    samples.push(
      await runTool(
        "ffmpeg",
        [
          ...["-v", "error", ...panelInput(panel), "-frames:v", "8", "-map", "0:v:0"],
          ...["-vf", await sampleFilter(panel, ratio, tableFolder), "-f", "rawvideo", "-"],
        ],
        { folder: tableFolder },
      ),
    );
  }
  return measureLevels(Buffer.concat(samples));
};

/** What a look has besides its colors. */
const lookFilters = (look: Look, height: number): string[] => {
  if (look === "dream") {
    return [
      `split[sharp][soft];[soft]gblur=sigma=${Math.round(height / 40)}[glow];[sharp][glow]blend=all_mode=screen:all_opacity=0.3`,
      "format=rgb24,vignette=angle=PI/7",
    ];
  }
  if (look === "night-vision") {
    const line = Math.max(Math.round(height / 270), 2);
    return [`drawgrid=w=iw+2:h=${line}:t=${line / 2}:c=black@0.25`, "vignette=angle=PI/4.5"];
  }
  if (look === "old-film") {
    return [
      "eq=brightness='0.035*sin(n*1.9)*sin(n*0.7)':eval=frame",
      "drawbox=x=iw*0.31:y=0:w=2:h=ih:color=white@0.35:t=fill:enable='lt(mod(n,53),4)'",
      "drawbox=x=iw*0.74:y=0:w=1:h=ih:color=black@0.5:t=fill:enable='lt(mod(n+20,71),7)'",
      "format=rgb24,vignette=angle=PI/4.6",
    ];
  }
  return [`format=rgb24,vignette=angle=PI/${look === "natural" ? 8 : 6}`];
};

const barsFilter = (width: number, height: number): string => {
  const bar = Math.round((height - width / CINEMA) / 2);
  return `drawbox=x=0:y=0:w=iw:h=${bar}:color=black:t=fill,drawbox=x=0:y=ih-${bar}:w=iw:h=${bar}:color=black:t=fill`;
};

/** Stays in RGB, because a change to YUV in between would guess the range of the source. */
const beginFilter = (
  transition: Transition,
  { height, width }: FilmShot,
  before: number,
): string => {
  const size = `${width}x${height}`;
  switch (transition) {
    case "black":
      return `,fade=t=in:st=0:d=${FADE_SECONDS}`;
    case "cut":
      return "";
    case "dissolve":
      return `,format=gbrap,fade=t=in:s=0:n=${DISSOLVE_FRAMES}:alpha=1[top];[${before}:v:0]format=gbrp,tpad=stop=-1:stop_mode=clone[under];[under][top]overlay=shortest=1:format=gbrp`;
    case "flash":
      return `,fade=t=in:s=0:n=${FLASH_FRAMES}:color=white`;
    case "iris":
      return `,format=gbrp,settb=1/${FILM_RATE}[open];color=black:s=${size}:r=${FILM_RATE}:d=${IRIS_SECONDS + 0.2},format=gbrp,settb=1/${FILM_RATE}[closed];[closed][open]xfade=transition=circleopen:duration=${IRIS_SECONDS}:offset=0`;
    case "leak":
      return `,format=gbrp[base];gradients=s=480x270:r=${FILM_RATE}:d=${LEAK_SECONDS}:c0=0xff9a3c:c1=0x3a0a00:c2=0xff5a1e:c3=0x000000:nb_colors=4:type=radial:speed=0.06:seed=7,gblur=sigma=40,scale=${width}:${height},format=gbrp,fade=t=out:st=0.1:d=${LEAK_SECONDS - 0.1},tpad=stop=-1:color=black[light];[base][light]blend=all_mode=screen:shortest=1`;
    case "whip":
      return `,format=gbrp,dblur=angle=0:radius=${Math.round(width / 12)}:enable='lt(n,${WHIP_FRAMES})'`;
  }
};

const ENCODE = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "14", "-bf", "0"];
const TIMES = ["-video_track_timescale", "12800"];

const totalFrames = ({ frames, tail }: FilmShot): number => frames + (tail?.frames ?? 0);

const pictureFilter = async (shot: FilmShot): Promise<string[]> => {
  const { cache, height, panels, speed, width } = shot;
  if (panels.length === 0) {
    const seconds = (totalFrames(shot) + 1) / FILM_RATE;
    return [`color=black:s=${width}x${height}:r=${FILM_RATE}:d=${seconds},format=gbrp[picture]`];
  }
  const output = { height, width: Math.floor(width / panels.length / 2) * 2 };
  const filters: string[] = [];
  for (const [index, panel] of panels.entries()) {
    const parts = { index, output, panel, speed, tableFolder: tableFolderOf(cache) };
    filters.push(await panelFilter(parts));
  }
  if (panels.length === 1) {
    return [...filters, "[panel0]null[picture]"];
  }
  const line = Math.max(Math.round(height / LINE_BETWEEN), 2);
  const lines = panels
    .slice(1)
    .map(
      (_, index) =>
        `drawbox=x=${output.width * (index + 1) - line / 2}:y=0:w=${line}:h=ih:color=white:t=fill`,
    );
  const inputs = panels.map(
    (_, index) => `[panel${index}]trim=end_frame=${totalFrames(shot) + 1}[side${index}]`,
  );
  const sides = panels.map((_, index) => `[side${index}]`).join("");
  return [
    ...filters,
    ...inputs,
    `${sides}hstack=inputs=${panels.length},pad=${width}:${height}:(ow-iw)/2:0,${lines.join(",")}[picture]`,
  ];
};

/**
 * Draws one shot of a film without sound. All looks and movements are in it, so that the shots only
 * have to be put one after another, and a change of one shot leaves the others as they are.
 */
export const renderFilmShot = async (shot: FilmShot): Promise<void> => {
  const { bars, cache, frames, height, look, panels, tail, tailBefore, target, transition, width } =
    shot;
  const ratio = width / Math.max(panels.length, 1) / height;
  const folder = tableFolderOf(cache);
  await mkdir(folder, { recursive: true });
  await withWorkFolder(cache, async (work) => {
    const name = `look-${randomUUID()}.cube`;
    const isCard = panels.length === 0;
    if (!isCard) {
      await writeFile(path.join(folder, name), lookTable(look, await measureShot(shot, ratio)));
    }
    const begin = transition === "dissolve" && !tailBefore ? "cut" : transition;
    const finish = isCard && look !== "old-film" ? [] : lookFilters(look, height);
    const graph = [
      ...(await pictureFilter(shot)),
      `[picture]${[...(isCard ? ["null"] : [`lut3d=${name}:interp=tetrahedral`]), ...finish].join(",")}${beginFilter(begin, shot, panels.length)},${[
        // After the transition, so that its light stays inside of the picture.
        ...(bars ? [barsFilter(width, height)] : []),
        VIDEO_RANGE,
        `noise=c0s=${GRAIN[look] ?? USUAL_GRAIN}:c0f=t`,
        `trim=end_frame=${totalFrames(shot)}`,
        "setparams=range=limited:color_primaries=bt709:color_trc=bt709:colorspace=bt709",
      ].join(
        ",",
      )}${tail ? `,split[whole][more];[whole]trim=end_frame=${frames}[video];[more]trim=start_frame=${frames},setpts=PTS-STARTPTS[tail]` : "[video]"}`,
    ].join(";\n");
    const graphFile = path.join(work, "graph.txt");
    await writeFile(graphFile, graph);
    const unfinished = path.join(work, "shot.mp4");
    const unfinishedTail = path.join(work, "tail.mp4");
    try {
      await render(
        [
          ...panels.flatMap(panelInput),
          ...(begin === "dissolve" && tailBefore ? ["-i", toolInput(tailBefore)] : []),
          ...["-/filter_complex", graphFile, "-map", "[video]", ...ENCODE, ...TIMES, unfinished],
          ...(tail ? ["-map", "[tail]", ...ENCODE, ...TIMES, unfinishedTail] : []),
        ],
        folder,
      );
    } finally {
      await rm(path.join(folder, name), { force: true });
    }
    if (tail) {
      await rename(unfinishedTail, tail.target);
    }
    await rename(unfinished, target);
  });
};
