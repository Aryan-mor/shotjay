import { and, eq, or } from "drizzle-orm";
import type { Connection } from "../database";
import { sources } from "../sources/table";
import type { FileId } from "./file-schema";
import { findFile } from "./query";
import { files } from "./table";

/**
 * Where the content of a file can be read now. First the small version that the camera wrote,
 * because it is much quicker to read, then the file itself, then other copies of it.
 */
export const listReadingPlaces = (db: Connection, id: FileId) => {
  const main = findFile(db, id);
  if (!main) {
    return [];
  }
  const rank = (place: { fingerprint: null | string; id: FileId }): number => {
    if (place.id === id) {
      return 1;
    }
    return place.fingerprint === main.fingerprint ? 2 : 0;
  };
  return db
    .select({
      fingerprint: files.fingerprint,
      hasSound: files.hasSound,
      height: files.height,
      folder: files.folder,
      id: files.id,
      name: files.name,
      root: sources.path,
      width: files.width,
    })
    .from(files)
    .innerJoin(sources, eq(sources.id, files.sourceId))
    .where(
      and(
        or(eq(files.id, id), eq(files.copyOf, id)),
        eq(files.isMissing, false),
        eq(sources.isOffline, false),
      ),
    )
    .all()
    .toSorted((one, other) => rank(one) - rank(other));
};

export type ReadingPlace = ReturnType<typeof listReadingPlaces>[number];
