import { readFile } from "node:fs/promises";
import type { Database } from "@packages/db/database";
import type { MomentId } from "@packages/db/moments/moment-schema";
import { readMoments } from "@packages/db/moments/query";
import { pictureFile } from "../library/library-paths";

export const MOST_PICTURES = 12;

/** The middle thumbnail of each moment, as a JPEG in base64. A moment without one is left out. */
export const readPictures = async (db: Database, library: string, ids: readonly MomentId[]) => {
  const found = await Promise.all(
    readMoments(db, ids).map(async ({ fileId, id, pictures, pictureSet }) => {
      const at = pictures[Math.floor(pictures.length / 2)];
      if (at === undefined) {
        return [];
      }
      try {
        const jpeg = await readFile(pictureFile(library, fileId, pictureSet, at), "base64");
        return [{ id, jpeg }];
      } catch {
        return [];
      }
    }),
  );
  return found.flat();
};
