import type { Dirent } from "node:fs";
import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import { mediaKindOf } from "./media-kind";
import type { FoundFile, Scan } from "./scan-schema";

const SYSTEM_FOLDERS = new Set(["$RECYCLE.BIN", "System Volume Information"]);

/** Names with a dot in front are hidden files, and the copies macOS makes on other drives. */
const isHidden = (name: string): boolean => name.startsWith(".") || SYSTEM_FOLDERS.has(name);

const readFoundFile = async (root: string, folder: string, name: string): Promise<FoundFile[]> => {
  const kind = mediaKindOf(name);
  if (!kind) {
    return [];
  }
  try {
    const { mtimeMs, size } = await stat(path.join(root, folder, name));
    return [{ folder, kind, modifiedAt: new Date(Math.trunc(mtimeMs)), name, size }];
  } catch {
    // It was deleted or moved a moment ago.
    return [];
  }
};

/** Lists all videos and photos in a folder and below it. Links are not followed. */
export const scanFolder = async (root: string): Promise<Scan> => {
  const scan: Scan = { files: [], skippedFiles: 0, unreadableFolders: [] };

  const openFolder = async (folder: string): Promise<Dirent[]> => {
    try {
      return await readdir(path.join(root, folder), { withFileTypes: true });
    } catch (error) {
      if (folder === "") {
        throw error;
      }
      scan.unreadableFolders.push(folder);
      return [];
    }
  };

  const visit = async (folder: string): Promise<void> => {
    const entries = (await openFolder(folder)).filter(({ name }) => !isHidden(name));
    const names = entries.filter((entry) => entry.isFile()).map(({ name }) => name);
    const found = await Promise.all(names.map((name) => readFoundFile(root, folder, name)));
    const files = found.flat();
    scan.files.push(...files);
    scan.skippedFiles += names.length - files.length;
    for (const entry of entries.filter((item) => item.isDirectory())) {
      await visit(path.posix.join(folder, entry.name));
    }
  };

  await visit("");
  return scan;
};
