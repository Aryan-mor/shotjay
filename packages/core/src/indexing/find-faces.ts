import { randomUUID } from "node:crypto";
import path from "node:path";
import type { z } from "zod";
import { faceIdSchema, faceVectorSchema } from "@packages/db/faces/face-schema";
import { millisecondsSchema } from "@packages/db/files/file-schema";
import { readFrame, saveJpegs } from "@packages/media/picture/frame";
import { createFaceFinder } from "@packages/vision/faces/find-faces";
import { FACE_SIZE } from "@packages/vision/faces/upright-face";
import { FACE_DETECTOR, FACE_RECOGNIZER } from "@packages/vision/model/model-files";
import type { FIND_FACES } from "./tasks";

type Finder = ReturnType<typeof createFaceFinder>;

/** Opening the models takes a moment, so the process keeps them. */
const finders = new Map<string, Finder>();

const finderOf = (model: string): Finder => {
  const finder =
    finders.get(model) ??
    createFaceFinder(
      {
        detector: path.join(model, FACE_DETECTOR.name),
        recognizer: path.join(model, FACE_RECOGNIZER.name),
      },
      process.platform === "win32" ? ["dml", "cpu"] : ["cpu"],
    );
  finders.set(model, finder);
  return finder;
};

const START = millisecondsSchema.parse(0);

export const findFacesIn = async ({
  model,
  pictures,
  times,
  ...source
}: z.output<typeof FIND_FACES.input>): Promise<z.output<typeof FIND_FACES.output>> => {
  const find = finderOf(model);
  const found: z.output<typeof FIND_FACES.output> = [];
  const uprights: { data: Uint8Array; name: string }[] = [];
  for (const at of times ?? [undefined]) {
    const frame = await readFrame({ ...source, at });
    for (const { box, score, sharpness, turn, upright, vector } of await find(frame)) {
      const id = faceIdSchema.parse(randomUUID());
      uprights.push({ data: upright.data, name: `${id}.jpg` });
      found.push({
        at: at ?? START,
        height: box.height / frame.height,
        id,
        score,
        sharpness,
        side: Math.min(box.width, box.height),
        turn,
        vector: faceVectorSchema.parse(new Uint8Array(vector.slice().buffer)),
        width: box.width / frame.width,
        x: box.x / frame.width,
        y: box.y / frame.height,
      });
    }
  }
  await saveJpegs(uprights, { folder: pictures, height: FACE_SIZE, width: FACE_SIZE });
  return found;
};
