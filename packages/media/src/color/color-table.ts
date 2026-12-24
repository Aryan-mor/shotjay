import { randomUUID } from "node:crypto";
import { rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { CORRECTIONS, type FlatProfile } from "./correction";

const STEPS = 33;
const LEVELS = Array.from({ length: STEPS }, (_, step) => step / (STEPS - 1));

/** The correction as a `.cube` table for ffmpeg. Red changes fastest. */
export const colorTable = (profile: FlatProfile): string => {
  const correct = CORRECTIONS[profile];
  const rows = LEVELS.flatMap((blue) =>
    LEVELS.flatMap((green) =>
      LEVELS.map((red) =>
        correct([red, green, blue])
          .map((value) => value.toFixed(5))
          .join(" "),
      ),
    ),
  );
  return `LUT_3D_SIZE ${STEPS}\n${rows.join("\n")}\n`;
};

const saveTable = async (folder: string, profile: FlatProfile): Promise<string> => {
  const name = `${profile}.cube`;
  const file = path.join(folder, name);
  const unfinished = `${file}.${randomUUID()}`;
  await writeFile(unfinished, colorTable(profile));
  await rename(unfinished, file);
  return name;
};

const saved = new Map<string, Promise<string>>();

/**
 * Returns the file name inside `folder`. Each table is written once in a run of the app, because
 * several ffmpeg processes read it at the same time.
 */
export const saveColorTable = (folder: string, profile: FlatProfile): Promise<string> => {
  const key = path.join(folder, profile);
  const table = saved.get(key) ?? saveTable(folder, profile);
  saved.set(key, table);
  table.catch(() => saved.delete(key));
  return table;
};
