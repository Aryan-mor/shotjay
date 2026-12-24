import { existsSync, renameSync } from "node:fs";
import path from "node:path";

/** The app's earlier name, and so the name of its data folder. */
const OLD_NAME = "Shotkeep";

/** In the order they move: the pointer to the library goes after what it may point at. */
const KEPT = ["models", "library", "library.json"] as const;

/** Electron holds this file in a data folder while the app of that folder runs. */
const LOCK_FILE = "lockfile";

/**
 * Moves the library and the models saved under the old name next to `userData` into it.
 * What `userData` already has stays. Throws while the old app is still running.
 */
export const adoptOldData = (userData: string): void => {
  const oldData = path.join(path.dirname(userData), OLD_NAME);
  const toMove = KEPT.filter(
    (name) => existsSync(path.join(oldData, name)) && !existsSync(path.join(userData, name)),
  );
  if (toMove.length === 0) {
    return;
  }
  if (existsSync(path.join(oldData, LOCK_FILE))) {
    throw new Error(`Close ${OLD_NAME}, then open Shotjay again.`);
  }
  for (const name of toMove) {
    renameSync(path.join(oldData, name), path.join(userData, name));
  }
};
