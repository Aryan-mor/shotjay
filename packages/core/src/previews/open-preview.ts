import { mkdir } from "node:fs/promises";
import path from "node:path";
import { findFileWithProfile } from "@packages/db/files/query";
import type { MomentId } from "@packages/db/moments/moment-schema";
import { findMoment } from "@packages/db/moments/query";
import type { CoreContext } from "../define-command";
import { readAnywhere } from "../indexing/read-anywhere";
import { sizeOf } from "../indexing/steps";
import { PREVIEW } from "../indexing/tasks";
import { cacheFolder, previewFolder } from "../library/library-paths";
import { isReady, MAX_PREVIEW_BYTES, trimPreviews } from "./preview-cache";

/** Returns the name of a file in the preview folder that shows a moment, and makes it if needed. */
export const openPreview = async (
  { db, folder, worker }: CoreContext,
  id: MomentId,
): Promise<string> => {
  const moment = findMoment(db, id);
  const file = moment && findFileWithProfile(db, moment.fileId);
  if (!file) {
    throw new Error("This moment is no longer in the library");
  }
  // New colors give a clip new moments, so the id also stands for the colors.
  const name = `${id}.${file.kind === "video" ? "mp4" : "jpg"}`;
  const previews = previewFolder(folder);
  const target = path.join(previews, name);
  if (await isReady(target)) {
    return name;
  }
  await mkdir(previews, { recursive: true });
  await readAnywhere(db, file.id, (place, source) =>
    worker.ask(PREVIEW, {
      ...sizeOf(place),
      cache: cacheFolder(folder),
      end: moment.end,
      file: source,
      hasSound: place.hasSound ?? false,
      kind: file.kind,
      profile: file.profile ?? "normal",
      start: moment.start,
      target,
    }),
  );
  await trimPreviews(previews, MAX_PREVIEW_BYTES);
  return name;
};
