import { readdir, rm, stat, utimes } from "node:fs/promises";
import path from "node:path";

/** Enough for some thousand moments. They are made again when they are needed. */
export const MAX_PREVIEW_BYTES = 2 * 1024 ** 3;

/** Whether a preview is ready. Marks it as used, so that others are removed first. */
export const isReady = async (file: string): Promise<boolean> => {
  const now = new Date();
  try {
    await utimes(file, now, now);
    return true;
  } catch {
    return false;
  }
};

/** Removes the previews that were not used for the longest time, until the rest is small enough. */
export const trimPreviews = async (folder: string, maxBytes: number): Promise<void> => {
  const files = await Promise.all(
    (await readdir(folder)).map(async (name) => {
      const file = path.join(folder, name);
      const { mtimeMs, size } = await stat(file);
      return { file, size, usedAt: mtimeMs };
    }),
  );
  let total = 0;
  for (const { file, size } of files.toSorted((one, other) => other.usedAt - one.usedAt)) {
    total += size;
    if (total > maxBytes) {
      await rm(file, { force: true });
    }
  }
};
