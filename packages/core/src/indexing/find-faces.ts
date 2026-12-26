import { randomUUID } from "node:crypto";
import type { z } from "zod";
import { faceIdSchema, faceVectorSchema } from "@packages/db/faces/face-schema";
import { millisecondsSchema } from "@packages/db/files/file-schema";
import { readFrame, saveJpegs } from "@packages/media/picture/frame";
import { FACE_SIZE } from "@packages/vision/faces/upright-face";
import { finderOf } from "./face-finder";
import type { FIND_FACES } from "./tasks";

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
