import { z } from "zod";
import {
  findFirstPicture,
  listCameras,
  listDatedFiles,
  saveClock,
} from "@packages/db/cameras/query";
import { findSource } from "@packages/db/sources/query";
import { sourceIdSchema } from "@packages/db/sources/source-id";
import { defineCommand } from "../define-command";
import { isFarFromAll } from "./far-cameras";

/** A hundred years. No clock is wrong by more. */
const MOST_DIFFERENCE = 100 * 366 * 24 * 60 * 60 * 1000;

const cameraSchema = z.object({
  /** Empty for the files that name no camera. */
  camera: z.string(),
  sourceId: sourceIdSchema,
});

export const CAMERA_COMMANDS = {
  "cameras.list": defineCommand({
    agents: false,
    description:
      "List the cameras of every folder with the first and last date of their files, and say which dates look wrong.",
    effect: "read",
    input: z.object({}),
    run: ({ db }) => {
      const cameras = listCameras(db);
      return cameras.map((camera) => ({
        ...camera,
        isSuspect: isFarFromAll(
          camera,
          cameras.filter((other) => other !== camera && other.sourceId === camera.sourceId),
        ),
      }));
    },
  }),
  "cameras.sample": defineCommand({
    agents: false,
    description: "Show one file of a camera, to find out when it was really taken.",
    effect: "read",
    input: cameraSchema.extend({
      /** Which file, by date. After the last one it starts again. */
      index: z.number().int().nonnegative(),
    }),
    run: ({ db }, { index, ...place }) => {
      const dated = listDatedFiles(db, place);
      const file = dated[index % Math.max(dated.length, 1)];
      if (!file?.capturedAt) {
        throw new Error("No file of this camera has a date");
      }
      const picture = findFirstPicture(db, file.id);
      return {
        count: dated.length,
        fileId: file.id,
        folder: file.folder,
        name: file.name,
        picture,
        /** What the camera wrote for the moment of the picture. */
        shownAt: new Date(file.capturedAt.getTime() + (picture?.at ?? 0)),
      };
    },
  }),
  "cameras.setClock": defineCommand({
    agents: false,
    description:
      "Say how many milliseconds the clock of a camera was off. Without a difference, what the camera wrote counts again. The files are not changed.",
    effect: "write",
    input: cameraSchema.extend({
      difference: z.number().int().min(-MOST_DIFFERENCE).max(MOST_DIFFERENCE).nullable(),
    }),
    run: ({ db }, { difference, ...place }) => {
      if (!findSource(db, place.sourceId)) {
        throw new Error("This folder is no longer in the library");
      }
      saveClock(db, place, difference);
    },
  }),
};
