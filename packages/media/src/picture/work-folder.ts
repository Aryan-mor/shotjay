import { randomUUID } from "node:crypto";
import { mkdir, rm } from "node:fs/promises";
import path from "node:path";

/** Cleared when a library is opened, because a process that was stopped leaves its files here. */
export const WORK_FOLDER = "work";
const TABLE_FOLDER = "color-tables";

export const tableFolderOf = (cache: string): string => path.join(cache, TABLE_FOLDER);

/** Gives `run` an empty folder and removes it afterwards. */
export const withWorkFolder = async <Result>(
  cache: string,
  run: (folder: string) => Promise<Result>,
): Promise<Result> => {
  const folder = path.join(cache, WORK_FOLDER, randomUUID());
  await mkdir(folder, { recursive: true });
  try {
    return await run(folder);
  } finally {
    await rm(folder, { force: true, maxRetries: 3, recursive: true });
  }
};

/** For a numbered row of pictures, ffmpeg would also replace a `%` in the folder. */
export const toolPattern = (folder: string, pattern: string): string =>
  path.join(folder.replaceAll("%", "%%"), pattern);
