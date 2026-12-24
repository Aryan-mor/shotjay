import { open } from "node:fs/promises";
import type { MediaKind } from "@packages/db/files/file-schema";
import type { FileDetails } from "./file-details";
import { readFingerprint } from "./fingerprint";
import { readPhotoDetails } from "./photo-details";
import { readVideoDetails } from "./video-details";

/** Opens the file for reading only and finds out what it is. */
export const identifyFile = async (path: string, kind: MediaKind): Promise<FileDetails> => {
  const file = await open(path, "r");
  try {
    if ((await file.stat()).size === 0) {
      throw new Error("This file is empty");
    }
    const readDetails = kind === "video" ? readVideoDetails : readPhotoDetails;
    const details = await readDetails(path, file);
    return { ...details, fingerprint: await readFingerprint(file) };
  } finally {
    await file.close();
  }
};
