import { z } from "zod";
import { millisecondsSchema } from "@packages/db/files/file-schema";
import { findFile } from "@packages/db/files/query";
import { momentIdSchema } from "@packages/db/moments/moment-schema";
import { findMoment } from "@packages/db/moments/query";
import {
  appendReelItem,
  deleteReel,
  deleteReelItem,
  findMomentAt,
  findReel,
  findReelItem,
  insertReel,
  listReelItems,
  listReels,
  saveOrder,
  saveRange,
  saveReel,
  type ReelItemDetails,
} from "@packages/db/reels/query";
import { reelIdSchema, reelItemIdSchema, type ReelId } from "@packages/db/reels/reel-schema";
import { defineCommand, type CoreContext } from "../define-command";
import { bestRangeOf } from "./best-range";
import { EXPORT_FORMATS, exportReel } from "./export-reel";
import { renderReel } from "./render-reel";

const LONGEST_NAME = 80;
const LONGEST_NOTE = 2000;

const nameSchema = z.string().trim().min(1, "Give the reel a name").max(LONGEST_NAME);
const noteSchema = z.string().trim().max(LONGEST_NOTE);

const getReel = ({ db }: CoreContext, id: ReelId) => {
  const reel = findReel(db, id);
  if (!reel) {
    throw new Error("This reel is no longer in the library");
  }
  return reel;
};

const describeItem = ({ db }: CoreContext, item: ReelItemDetails) => {
  const moment = findMomentAt(db, item.fileId, item);
  return {
    best: bestRangeOf(moment),
    duration: item.duration,
    end: item.end,
    fileId: item.fileId,
    folder: item.folder,
    id: item.id,
    isMissing: item.isMissing || item.isOffline,
    kind: item.kind,
    /** The moment that shows this stretch now. Null before the file is split again. */
    momentId: moment?.id ?? null,
    name: item.name,
    picture:
      moment?.pictureAt === undefined ? null : { at: moment.pictureAt, set: moment.pictureSet },
    start: item.start,
  };
};

export const REEL_COMMANDS = {
  "reels.add": defineCommand({
    agents: true,
    description: "Put a moment at the end of a reel, with its whole length.",
    effect: "write",
    input: z.object({ id: reelIdSchema, momentId: momentIdSchema }),
    run: (context, { id, momentId }) => {
      getReel(context, id);
      const { db } = context;
      const moment = findMoment(db, momentId);
      if (!moment) {
        throw new Error("This moment is no longer in the library");
      }
      const { end, fileId, start } = moment;
      return appendReelItem(db, { end, fileId, reelId: id, start });
    },
  }),
  "reels.create": defineCommand({
    agents: true,
    description: "Start a new, empty reel.",
    effect: "write",
    input: z.object({ name: nameSchema, note: noteSchema.default("") }),
    run: ({ db }, { name, note }) => insertReel(db, name, note),
  }),
  "reels.delete": defineCommand({
    agents: false,
    description: "Delete a reel. The files and moments stay.",
    effect: "delete",
    input: z.object({ id: reelIdSchema }),
    run: ({ db }, { id }) => {
      deleteReel(db, id);
    },
  }),
  "reels.export": defineCommand({
    agents: true,
    description:
      "Write a reel as JSON, CSV or OpenTimelineIO into the exports folder of the library, and return the path of the new file.",
    effect: "write",
    input: z.object({ format: z.enum(EXPORT_FORMATS), id: reelIdSchema }),
    run: (context, { format, id }) => exportReel(context, getReel(context, id), format),
  }),
  "reels.list": defineCommand({
    agents: true,
    description: "List the reels with the number of their items and their length in milliseconds.",
    effect: "read",
    input: z.object({}),
    run: ({ db }) => listReels(db),
  }),
  "reels.read": defineCommand({
    agents: true,
    description: "Describe a reel and its items in order. Times are in milliseconds.",
    effect: "read",
    input: z.object({ id: reelIdSchema }),
    run: (context, { id }) => {
      const reel = getReel(context, id);
      const items = listReelItems(context.db, id).map((item) => describeItem(context, item));
      return { ...reel, items };
    },
  }),
  "reels.remove-item": defineCommand({
    agents: true,
    description: "Take one item out of its reel.",
    effect: "write",
    input: z.object({ itemId: reelItemIdSchema }),
    run: ({ db }, { itemId }) => {
      deleteReelItem(db, itemId);
    },
  }),
  "reels.render": defineCommand({
    // It takes minutes, and an agent's app can stop waiting before that.
    agents: false,
    description:
      "Make an MP4 video of a reel in the exports folder of the library, and return the path of the new file.",
    effect: "write",
    input: z.object({ id: reelIdSchema }),
    run: (context, { id }) => renderReel(context, getReel(context, id)),
  }),
  "reels.reorder": defineCommand({
    agents: true,
    description: "Put the items of a reel in a new order. Name every item of the reel once.",
    effect: "write",
    input: z.object({ id: reelIdSchema, itemIds: z.array(reelItemIdSchema) }),
    run: (context, { id, itemIds }) => {
      getReel(context, id);
      const { db } = context;
      db.transaction((tx) => {
        const current = new Set(listReelItems(tx, id).map((item) => item.id));
        const isSame =
          itemIds.length === current.size &&
          new Set(itemIds).size === current.size &&
          itemIds.every((itemId) => current.has(itemId));
        if (!isSame) {
          throw new Error("The reel changed in the meantime. Try again.");
        }
        saveOrder(tx, itemIds);
      });
    },
  }),
  "reels.save": defineCommand({
    agents: true,
    description: "Change the name and the note of a reel.",
    effect: "write",
    input: z.object({ id: reelIdSchema, name: nameSchema, note: noteSchema }),
    run: (context, { id, name, note }) => {
      getReel(context, id);
      saveReel(context.db, id, { name, note });
    },
  }),
  "reels.set-range": defineCommand({
    agents: true,
    description:
      "Choose which stretch of its video an item uses, in milliseconds from the start of the file.",
    effect: "write",
    input: z.object({
      end: millisecondsSchema,
      itemId: reelItemIdSchema,
      start: millisecondsSchema,
    }),
    run: ({ db }, { end, itemId, start }) => {
      const item = findReelItem(db, itemId);
      const file = item && findFile(db, item.fileId);
      if (!file) {
        throw new Error("This item is no longer in the reel");
      }
      if (file.kind === "photo") {
        throw new Error("A photo has no seconds to choose");
      }
      if (start >= end) {
        throw new Error("The end must be after the start");
      }
      if (file.duration !== null && end > file.duration) {
        throw new Error("The end is after the end of the video");
      }
      saveRange(db, itemId, { end, start });
    },
  }),
};
