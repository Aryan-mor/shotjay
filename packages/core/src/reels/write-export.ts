import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const LONGEST_FILE_NAME = 80;
// eslint-disable-next-line no-control-regex -- Windows does not allow them in a name
const FORBIDDEN = /[<>:"/\\|?*\u0000-\u001F]/g;
/** Windows keeps these for devices, with any ending. */
const DEVICE = /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i;

export const safeFileName = (name: string): string => {
  const clean = name
    .replaceAll(FORBIDDEN, "-")
    .slice(0, LONGEST_FILE_NAME)
    .replaceAll(/^[\s.]+|[\s.]+$/g, "");
  if (!clean) {
    return "reel";
  }
  return DEVICE.test(clean) ? `_${clean}` : clean;
};

const isTaken = (error: unknown): boolean =>
  error instanceof Error && "code" in error && error.code === "EEXIST";

/** Writes a new file and never replaces one: "name.csv", then "name 2.csv". */
export const writeExport = async (
  folder: string,
  name: string,
  ending: string,
  content: string,
): Promise<string> => {
  await mkdir(folder, { recursive: true });
  for (let number = 1; ; number += 1) {
    const suffix = number === 1 ? "" : ` ${number}`;
    const file = path.join(folder, `${safeFileName(name)}${suffix}.${ending}`);
    try {
      await writeFile(file, content, { flag: "wx" });
      return file;
    } catch (error) {
      if (!isTaken(error)) {
        throw error;
      }
    }
  }
};
