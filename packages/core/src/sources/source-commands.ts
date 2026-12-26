import { stat } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { colorProfileSchema } from "@packages/db/files/color-profile-schema";
import { summarizeFolders } from "@packages/db/files/folder-summary";
import { listUnmarkedVideos } from "@packages/db/files/query";
import { listWork } from "@packages/db/jobs/work-list";
import {
  deleteSource,
  findSource,
  insertSource,
  listSources,
  saveFolderColor,
  updateSource,
} from "@packages/db/sources/query";
import { sourceIdSchema, type SourceId } from "@packages/db/sources/source-id";
import type { Source } from "@packages/db/sources/table";
import { tableFolderOf } from "@packages/media/picture/work-folder";
import { defineCommand, type CoreContext } from "../define-command";
import { estimateWork } from "../estimate/estimate";
import { possibleSteps } from "../indexing/possible-steps";
import { COLOR_SAMPLES } from "../indexing/tasks";
import { cacheFolder } from "../library/library-paths";
import { changeColors } from "../moments/change-colors";
import { overlaps } from "./overlap";

const folderPlaceSchema = z.object({
  /** Inside the source, with `/`. Empty for the source itself. */
  folder: z.string(),
  sourceId: sourceIdSchema,
});

const getSource = ({ db }: CoreContext, id: SourceId): Source => {
  const source = findSource(db, id);
  if (!source) {
    throw new Error("This folder is no longer in the library");
  }
  return source;
};

const isFolder = async (place: string): Promise<boolean> => {
  try {
    return (await stat(place)).isDirectory();
  } catch {
    return false;
  }
};

const checkNewSource = async ({ db, folder }: CoreContext, place: string): Promise<void> => {
  if (!(await isFolder(place))) {
    throw new Error("This folder could not be opened");
  }
  const other = listSources(db).find((source) => overlaps(source.path, place));
  if (other) {
    throw new Error(
      other.path === place
        ? "This folder is already in the library"
        : `This folder overlaps with one that is already in the library: ${other.path}`,
    );
  }
  if (overlaps(place, folder)) {
    throw new Error("Shotjay saves its own library there, so it cannot be a folder with footage");
  }
};

export const SOURCE_COMMANDS = {
  "folders.samples": defineCommand({
    agents: false,
    description:
      "Show how a clip of a folder looks with each color profile. Only clips without a mark of the camera count.",
    effect: "read",
    input: folderPlaceSchema.extend({
      /** Which clip to use. After the last one it starts again. */
      clip: z.number().int().nonnegative(),
    }),
    run: async (context, { clip, folder, sourceId }) => {
      const source = getSource(context, sourceId);
      const clips = listUnmarkedVideos(context.db, sourceId, folder);
      const file = clips[clip % Math.max(clips.length, 1)];
      if (!file) {
        throw new Error("No clip of this folder can be opened now");
      }
      const samples = await context.worker.ask(COLOR_SAMPLES, {
        duration: file.duration,
        file: path.join(source.path, folder, file.name),
        tableFolder: tableFolderOf(cacheFolder(context.folder)),
      });
      return { clips: clips.length, name: file.name, samples };
    },
  }),
  "folders.setColor": defineCommand({
    agents: false,
    description:
      "Choose the color profile for the clips of a folder in which the camera left no mark.",
    effect: "write",
    input: folderPlaceSchema.extend({ profile: colorProfileSchema.nullable() }),
    run: (context, { profile, ...place }) => {
      getSource(context, place.sourceId);
      changeColors(context, (tx) => {
        saveFolderColor(tx, place, profile);
      });
    },
  }),
  "sources.add": defineCommand({
    agents: false,
    description: "Add a folder with videos and photos. Its files are only read, never changed.",
    effect: "write",
    input: z.object({ path: z.string().refine(path.isAbsolute, "Choose a folder") }),
    run: async (context, input) => {
      const place = path.resolve(input.path);
      await checkNewSource(context, place);
      const source = insertSource(context.db, place);
      context.queue.scan([source.id]);
      return source;
    },
  }),
  "sources.list": defineCommand({
    agents: true,
    description:
      "List the added folders, with a summary of each folder inside them. For a folder that was not started, also say how many milliseconds and bytes that would take.",
    effect: "read",
    input: z.object({}),
    run: ({ db, models, queue }) => {
      const folders = summarizeFolders(db);
      const { scanning } = queue.status();
      const { forSource } = estimateWork(listWork(db), { steps: possibleSteps(db, models) });
      return listSources(db).map((source) => ({
        ...source,
        /** What looking through the folder takes, until the user starts it. */
        estimate: source.isStarted ? null : forSource(source.id),
        folders: folders.filter(({ sourceId }) => sourceId === source.id),
        isScanning: scanning.includes(source.id),
      }));
    },
  }),
  "sources.remove": defineCommand({
    agents: false,
    description:
      "Take a folder out of the library, with everything Shotjay knows about it, including its items in reels. The files stay.",
    effect: "delete",
    input: z.object({ id: sourceIdSchema }),
    run: ({ db, queue }, { id }) => {
      deleteSource(db, id);
      queue.checkCopies();
    },
  }),
  "sources.start": defineCommand({
    agents: false,
    description:
      "Look through the files of a folder and find the moments in them. This takes time and space, see sources.list.",
    effect: "write",
    input: z.object({ id: sourceIdSchema }),
    run: (context, { id }) => {
      updateSource(context.db, getSource(context, id).id, { isStarted: true });
      context.queue.checkCopies();
    },
  }),
  "sources.scan": defineCommand({
    agents: false,
    description: "Look for new, changed and missing files in a folder.",
    effect: "write",
    input: z.object({ id: sourceIdSchema }),
    run: (context, { id }) => {
      context.queue.scan([getSource(context, id).id]);
    },
  }),
};
