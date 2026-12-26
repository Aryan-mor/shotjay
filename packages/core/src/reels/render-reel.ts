import { access } from "node:fs/promises";
import path from "node:path";
import { listReelItems, type ReelItemDetails } from "@packages/db/reels/query";
import type { Reel } from "@packages/db/reels/table";
import { withWorkFolder } from "@packages/media/picture/work-folder";
import { rateParts } from "@packages/media/render/frame-rate";
import type { CoreContext } from "../define-command";
import { JOIN_SHOTS, RENDER_SHOT } from "../indexing/tasks";
import { WorkerBlockedError } from "../indexing/worker";
import { cacheFolder, exportFolder } from "../library/library-paths";
import { PHOTO_LENGTH } from "./export-formats";
import { pathOfItem } from "./export-reel";
import { outputRate } from "./output-rate";
import { copyExport } from "./write-export";

interface ShotPlan {
  rate: string;
  target: string;
}

const frameCount = ({ end, kind, start }: ReelItemDetails, rate: string): number => {
  const { frames, per } = rateParts(rate);
  const length = kind === "photo" ? PHOTO_LENGTH : end - start;
  return Math.max(Math.round((length * frames) / per / 1000), 1);
};

/** From the file itself, never from the small version that a camera writes next to it. */
const renderItem = async (
  { folder, worker }: CoreContext,
  item: ReelItemDetails,
  { rate, target }: ShotPlan,
): Promise<void> => {
  const file = pathOfItem(item);
  try {
    await access(file);
  } catch {
    throw new Error(`${item.name} cannot be read. Connect its drive and try again.`);
  }
  try {
    await worker.ask(RENDER_SHOT, {
      cache: cacheFolder(folder),
      file,
      frames: frameCount(item, rate),
      hasSound: item.hasSound ?? false,
      kind: item.kind,
      profile: item.profile ?? "normal",
      rate,
      start: item.start,
      target,
    });
  } catch (error) {
    if (error instanceof WorkerBlockedError || !(error instanceof Error)) {
      throw error;
    }
    throw new Error(`${item.name}: ${error.message}`, { cause: error });
  }
};

/** Makes an MP4 of the items one after another and returns its path. */
export const renderReel = async (context: CoreContext, { id, name }: Reel): Promise<string> => {
  const { db, folder, worker } = context;
  const items = listReelItems(db, id);
  if (items.length === 0) {
    throw new Error("This reel is empty");
  }
  const rate = outputRate(items.filter(({ kind }) => kind === "video"));
  return withWorkFolder(cacheFolder(folder), async (work) => {
    const shots: string[] = [];
    for (const [index, item] of items.entries()) {
      const shot = `${index}.mov`;
      await renderItem(context, item, { rate, target: path.join(work, shot) });
      shots.push(shot);
    }
    const video = path.join(work, "reel.mp4");
    await worker.ask(JOIN_SHOTS, { folder: work, shots, target: video });
    return copyExport(exportFolder(folder), name, "mp4", video);
  });
};
