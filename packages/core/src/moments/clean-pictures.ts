import { rmdirSync } from "node:fs";
import { readdir, rm } from "node:fs/promises";
import path from "node:path";
import type { Database } from "@packages/db/database";
import { fileIdSchema, type FileId } from "@packages/db/files/file-schema";
import { listPictureSets } from "@packages/db/moments/query";
import { filePictureFolder, pictureFolder } from "../library/library-paths";

const listNames = async (folder: string): Promise<string[]> => {
  try {
    return await readdir(folder);
  } catch {
    return [];
  }
};

/** Does nothing when there are pictures in it. */
const removeIfEmpty = (folder: string): void => {
  try {
    rmdirSync(folder);
  } catch {
    // Another set of pictures came in the meantime, or the folder is gone already.
  }
};

interface CleanParts {
  db: Database;
  folder: string;
  /** New pictures of this file are being made now, so they are not in the database yet. */
  isBusy: (id: FileId) => boolean;
}

/** Removes the pictures of one file that no moment uses any more. */
export const cleanFilePictures = async (
  { db, folder, isBusy }: CleanParts,
  id: FileId,
): Promise<void> => {
  const place = filePictureFolder(folder, id);
  const names = await listNames(place);
  if (isBusy(id)) {
    return;
  }
  const used = new Set<string>(listPictureSets(db, id));
  // Only the sets from before. The file can be split again while they are removed.
  for (const name of names.filter((set) => !used.has(set))) {
    await rm(path.join(place, name), { force: true, maxRetries: 3, recursive: true });
  }
  if (!isBusy(id)) {
    removeIfEmpty(place);
  }
};

/** Removes the pictures that no moment uses any more. */
export const cleanPictures = async (parts: CleanParts): Promise<void> => {
  for (const name of await listNames(pictureFolder(parts.folder))) {
    const id = fileIdSchema.safeParse(name);
    if (id.success) {
      await cleanFilePictures(parts, id.data);
    }
  }
};
