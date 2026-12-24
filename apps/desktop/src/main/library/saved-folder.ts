import { app } from "electron";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";

const savedSchema = z.object({ folder: z.string().refine(path.isAbsolute) });

const savedFile = (): string => path.join(app.getPath("userData"), "library.json");

export const defaultFolder = (): string => path.join(app.getPath("userData"), "library");

/** The folder the user chose for the library. Undefined when the default one is used. */
export const readSavedFolder = (): string | undefined => {
  try {
    return savedSchema.parse(JSON.parse(readFileSync(savedFile(), "utf8"))).folder;
  } catch {
    return undefined;
  }
};

export const saveFolder = (folder: string): void => {
  if (folder === defaultFolder()) {
    rmSync(savedFile(), { force: true });
    return;
  }
  writeFileSync(savedFile(), JSON.stringify({ folder }));
};
