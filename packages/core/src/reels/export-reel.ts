import path from "node:path";
import { findMomentAt, listReelItems, type ReelItemDetails } from "@packages/db/reels/query";
import type { Reel } from "@packages/db/reels/table";
import type { CoreContext } from "../define-command";
import { TIMECODE } from "../indexing/tasks";
import { exportFolder } from "../library/library-paths";
import { bestRangeOf } from "./best-range";
import { toCsv, toJson, toOtio, type ExportItem, type ExportReel } from "./export-formats";
import { writeExport } from "./write-export";

export const EXPORT_FORMATS = ["csv", "json", "otio"] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

const WRITERS: Record<ExportFormat, (reel: ExportReel) => string> = {
  csv: toCsv,
  json: toJson,
  otio: toOtio,
};

export const pathOfItem = ({ folder, name, root }: ReelItemDetails): string =>
  path.join(root, folder, name);

/** Only a timeline needs it, and only from videos. It is not saved, so the file must be there. */
const readTimecodes = async (
  { worker }: CoreContext,
  items: readonly ReelItemDetails[],
): Promise<Map<string, null | string>> => {
  const found = new Map<string, null | string>();
  for (const item of items.filter(({ kind }) => kind === "video")) {
    const file = pathOfItem(item);
    if (found.has(file)) {
      continue;
    }
    try {
      found.set(file, await worker.ask(TIMECODE, { file }));
    } catch {
      throw new Error(`${item.name} cannot be read. Connect its drive and export again.`);
    }
  }
  return found;
};

export const exportReel = async (
  context: CoreContext,
  { id, name, note }: Reel,
  format: ExportFormat,
): Promise<string> => {
  const { db, folder } = context;
  const items = listReelItems(db, id);
  if (items.length === 0) {
    throw new Error("This reel is empty");
  }
  const timecodes =
    format === "otio" ? await readTimecodes(context, items) : new Map<string, null | string>();
  const rows = items.map((item): ExportItem => {
    const moment = findMomentAt(db, item.fileId, item);
    const file = pathOfItem(item);
    return {
      best: bestRangeOf(moment),
      duration: item.duration,
      end: item.end,
      frameRate: item.frameRate,
      hasSound: item.hasSound ?? false,
      kind: item.kind,
      name: item.name,
      path: file,
      start: item.start,
      timecode: timecodes.get(file) ?? null,
    };
  });
  const content = WRITERS[format]({ items: rows, name, note });
  return writeExport(exportFolder(folder), name, format, content);
};
