import { access } from "node:fs/promises";

const exists = async (path: string): Promise<boolean> => {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
};

/** Tells a file that is gone from one whose whole source cannot be reached now. */
export const whereabouts = async (
  root: string,
  file: string,
): Promise<"gone" | "here" | "offline"> => {
  if (await exists(file)) {
    return "here";
  }
  return (await exists(root)) ? "gone" : "offline";
};
