import type { z } from "zod";
import { mixFilm } from "@packages/audio/mix";
import { readSong } from "@packages/audio/read-song";
import { downloadSong, findSongs } from "@packages/audio/youtube";
import { makeColorSamples } from "@packages/media/color/color-samples";
import { drawStrip } from "@packages/media/film/draw-strip";
import { drawFilmSheet, joinFilm } from "@packages/media/film/join-film";
import { renderFilmShot } from "@packages/media/film/render-shot";
import { scanFolder } from "@packages/media/folder/scan-folder";
import { identifyFile } from "@packages/media/identify/identify-file";
import { readTimecode } from "@packages/media/identify/timecode";
import { measureVideo } from "@packages/media/measure/measure-video";
import { makePreview } from "@packages/media/preview/make-preview";
import { joinShots, renderShot } from "@packages/media/render/render-video";
import { MissingToolError } from "@packages/media/run-tool";
import { splitPhoto } from "@packages/media/split/split-photo";
import { splitVideo } from "@packages/media/split/split-video";
import { ModelError } from "@packages/vision/encode/model";
import { toProblem } from "../problem";
import { transcribeFile } from "../speech/transcribe-file";
import { embedPhoto, embedPictures, embedTexts } from "./embed";
import { findFacesIn } from "./find-faces";
import { followFacesIn } from "./follow-faces";
import {
  COLOR_SAMPLES,
  DOWNLOAD_SONG,
  DRAW_STRIP,
  EMBED_PHOTO,
  EMBED_PICTURES,
  EMBED_TEXTS,
  FILM_SHEET,
  FILM_SHOT,
  FIND_FACES,
  FIND_SONGS,
  FOLLOW_FACES,
  IDENTIFY,
  JOIN_FILM,
  JOIN_SHOTS,
  MEASURE,
  MIX_FILM,
  PREVIEW,
  READ_SONG,
  RENDER_SHOT,
  requestSchema,
  SCAN,
  SPLIT_PHOTO,
  SPLIT_VIDEO,
  TIMECODE,
  TRANSCRIBE,
  type Reply,
  type Task,
} from "./tasks";

type Runner = (input: unknown) => Promise<unknown>;

const runner = <Input extends z.ZodType, Output extends z.ZodType>(
  task: Task<Input, Output>,
  run: (input: z.output<Input>) => Promise<z.output<Output>>,
): [string, Runner] => [task.name, async (input) => run(task.input.parse(input))];

const RUNNERS = new Map([
  runner(COLOR_SAMPLES, ({ tableFolder, ...clip }) => makeColorSamples(clip, tableFolder)),
  runner(DOWNLOAD_SONG, ({ folder, link }) => downloadSong(link, folder)),
  runner(DRAW_STRIP, drawStrip),
  runner(EMBED_PICTURES, ({ model, pictures }) => embedPictures(model, pictures)),
  runner(EMBED_PHOTO, ({ file, model }) => embedPhoto(model, file)),
  runner(EMBED_TEXTS, ({ model, texts }) => embedTexts(model, texts)),
  runner(FILM_SHEET, drawFilmSheet),
  runner(FILM_SHOT, renderFilmShot),
  runner(FIND_FACES, findFacesIn),
  runner(FIND_SONGS, ({ count, words }) => findSongs(words, count)),
  runner(FOLLOW_FACES, followFacesIn),
  runner(IDENTIFY, ({ file, kind }) => identifyFile(file, kind)),
  runner(JOIN_FILM, joinFilm),
  runner(JOIN_SHOTS, joinShots),
  runner(MEASURE, measureVideo),
  runner(MIX_FILM, mixFilm),
  runner(PREVIEW, makePreview),
  runner(READ_SONG, readSong),
  runner(RENDER_SHOT, renderShot),
  runner(SCAN, ({ root }) => scanFolder(root)),
  runner(SPLIT_PHOTO, ({ folders, photo }) => splitPhoto(photo, folders)),
  runner(SPLIT_VIDEO, ({ clip, folders }) => splitVideo(clip, folders)),
  runner(TIMECODE, ({ file }) => readTimecode(file)),
  runner(TRANSCRIBE, transcribeFile),
]);

const whatBlocks = (error: unknown): Extract<Reply, { ok: false }>["blocks"] => {
  if (error instanceof MissingToolError) {
    return "everything";
  }
  return error instanceof ModelError ? "model" : "nothing";
};

/** What the indexer process does with a message from the app. */
export const runTask = async (message: unknown): Promise<Reply> => {
  const { id, input, name } = requestSchema.parse(message);
  try {
    const run = RUNNERS.get(name);
    if (!run) {
      throw new Error(`Unknown task: ${name}`);
    }
    return { id, ok: true, value: await run(input) };
  } catch (error) {
    return { ...toProblem(error), blocks: whatBlocks(error), id };
  }
};
