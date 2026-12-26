import type { z } from "zod";
import { makeColorSamples } from "@packages/media/color/color-samples";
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
import {
  COLOR_SAMPLES,
  EMBED_PHOTO,
  EMBED_PICTURES,
  EMBED_TEXTS,
  FIND_FACES,
  IDENTIFY,
  JOIN_SHOTS,
  MEASURE,
  PREVIEW,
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
  runner(EMBED_PICTURES, ({ model, pictures }) => embedPictures(model, pictures)),
  runner(EMBED_PHOTO, ({ file, model }) => embedPhoto(model, file)),
  runner(EMBED_TEXTS, ({ model, texts }) => embedTexts(model, texts)),
  runner(FIND_FACES, findFacesIn),
  runner(IDENTIFY, ({ file, kind }) => identifyFile(file, kind)),
  runner(JOIN_SHOTS, joinShots),
  runner(MEASURE, measureVideo),
  runner(PREVIEW, makePreview),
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
