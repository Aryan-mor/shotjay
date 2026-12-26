import { mkdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { FILM_RATE } from "@packages/film/vocabulary";
import { withWorkFolder } from "../picture/work-folder";
import { runTool, streamTool, toolInput } from "../run-tool";
import type { FilmSheet, JoinFilm } from "./film-schema";

const QUALITY: Record<JoinFilm["quality"], string[]> = {
  draft: ["-preset", "veryfast", "-crf", "24", "-c:a", "aac", "-b:a", "160k"],
  final: [
    ...["-preset", "medium", "-crf", "19", "-maxrate", "16M", "-bufsize", "32M"],
    ...["-c:a", "aac", "-b:a", "320k"],
  ],
  phone: ["-preset", "medium", "-crf", "26", "-c:a", "aac", "-b:a", "128k"],
};

const COLORS = [
  ...["-pix_fmt", "yuv420p", "-colorspace", "bt709"],
  ...["-color_primaries", "bt709", "-color_trc", "bt709"],
];

const LIST_FILE = "shots.txt";
const TEXT_FILE = "text.ass";

/** Between quotes, the list needs a quote in a name to be written like this. */
const listed = (file: string): string =>
  `file '${file.replaceAll("\\", "/").replaceAll("'", String.raw`'\''`)}'\n`;

/** Puts the shots one after another, with their words and their sound. */
export const joinFilm = async ({
  cache,
  fadeOut,
  frames,
  height,
  quality,
  shots,
  sound,
  target,
  text,
}: JoinFilm): Promise<void> => {
  const seconds = frames / FILM_RATE;
  await mkdir(path.dirname(target), { recursive: true });
  await withWorkFolder(cache, async (work) => {
    await writeFile(path.join(work, LIST_FILE), shots.map(listed).join(""));
    if (text !== undefined) {
      await writeFile(path.join(work, TEXT_FILE), text);
    }
    const filter = [
      ...(text === undefined ? [] : [`ass=${TEXT_FILE}`]),
      ...(fadeOut > 0 ? [`fade=t=out:st=${(seconds - fadeOut).toFixed(3)}:d=${fadeOut}`] : []),
      `scale=-2:${height}`,
    ].join(",");
    await streamTool(
      [
        ...["-v", "error", "-nostats", "-progress", "pipe:1"],
        ...["-f", "concat", "-safe", "0", "-i", LIST_FILE, "-i", toolInput(sound)],
        ...["-map", "0:v:0", "-map", "1:a:0", "-vf", filter, "-frames:v", String(frames)],
        ...["-c:v", "libx264", ...COLORS, ...QUALITY[quality], "-t", seconds.toFixed(3)],
        ...["-movflags", "+faststart", "film.mp4"],
      ],
      { folder: work, onData: () => undefined, onMessage: () => false },
    );
    await rename(path.join(work, "film.mp4"), target);
  });
};

const SHEET_COLUMNS = 5;
const SHEET_PICTURE = "320:180";

/** One picture for each shot, in rows, for somebody who judges the film. */
export const drawFilmSheet = async ({ frames, target, video }: FilmSheet): Promise<void> => {
  await mkdir(path.dirname(target), { recursive: true });
  const wanted = frames.map((frame) => `eq(n,${frame})`).join("+");
  const rows = Math.ceil(frames.length / SHEET_COLUMNS);
  await runTool("ffmpeg", [
    ...["-v", "error", "-y", "-i", toolInput(video), "-an", "-vf"],
    `select='${wanted}',scale=${SHEET_PICTURE},tile=${SHEET_COLUMNS}x${rows}:padding=4:margin=4`,
    ...["-frames:v", "1", "-fps_mode", "passthrough", "-q:v", "4", "-update", "1", target],
  ]);
};
