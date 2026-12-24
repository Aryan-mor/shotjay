import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { isInside } from "../sources/overlap";

export const LIBRARY_FILE = "library.sqlite";

export const hasLibrary = (folder: string): boolean => existsSync(path.join(folder, LIBRARY_FILE));

/**
 * Explains why a folder cannot hold a library. Empty when it can.
 * `sourcePaths` are folders with footage, in which the app never writes.
 */
export const libraryFolderProblem = (folder: string, sourcePaths: readonly string[]): string => {
  if (sourcePaths.some((source) => isInside(source, folder))) {
    return "This folder is part of your footage. Shotjay never writes there, so choose another one.";
  }
  if (hasLibrary(folder) || !existsSync(folder) || readdirSync(folder).length === 0) {
    return "";
  }
  return "This folder already holds other files. Choose an empty folder, or one with a Shotjay library.";
};
