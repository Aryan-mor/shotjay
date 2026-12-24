import { randomUUID } from "node:crypto";
import type { Connection, Database } from "@packages/db/database";
import { fileIdSchema, type FileId } from "@packages/db/files/file-schema";
import { insertFiles, listSourceFiles, saveIsMissing, updateFile } from "@packages/db/files/query";
import type { File } from "@packages/db/files/table";
import { requestJob } from "@packages/db/jobs/query";
import { updateSource } from "@packages/db/sources/query";
import type { SourceId } from "@packages/db/sources/source-id";
import type { FoundFile, Scan } from "@packages/media/folder/scan-schema";

type Place = Pick<File, "folder" | "name">;
const placeOf = ({ folder, name }: Place): string => `${folder}/${name}`;

const isChanged = (known: File, { modifiedAt, size }: FoundFile): boolean =>
  known.size !== size || known.modifiedAt.getTime() !== modifiedAt.getTime();

const isBelow = (folder: string, parent: string): boolean =>
  folder === parent || folder.startsWith(`${parent}/`);

const addNew = (db: Connection, sourceId: SourceId, found: readonly FoundFile[]): void => {
  const rows = found.map((file) => ({
    ...file,
    id: fileIdSchema.parse(randomUUID()),
    isMissing: false,
    sourceId,
  }));
  insertFiles(db, rows);
  for (const { id } of rows) {
    requestJob(db, id, "identify");
  }
};

const readAgain = (db: Connection, id: FileId, { modifiedAt, size }: FoundFile): void => {
  updateFile(db, id, { modifiedAt, size });
  requestJob(db, id, "identify");
};

/** Compares what is in a folder now with what the library knows. Nothing is removed. */
export const saveScan = (db: Database, sourceId: SourceId, scan: Scan): void => {
  db.transaction((tx) => {
    const known = new Map(listSourceFiles(tx, sourceId).map((file) => [placeOf(file), file]));
    const found = new Map(scan.files.map((file) => [placeOf(file), file]));

    addNew(
      tx,
      sourceId,
      scan.files.filter((file) => !known.has(placeOf(file))),
    );
    for (const [place, file] of found) {
      const before = known.get(place);
      if (before && isChanged(before, file)) {
        readAgain(tx, before.id, file);
      }
    }

    const files = [...known.values()];
    const isUnknown = ({ folder }: File): boolean =>
      scan.unreadableFolders.some((parent) => isBelow(folder, parent));
    const isHere = (file: File): boolean => found.has(placeOf(file));
    const back = files.filter((file) => file.isMissing && isHere(file));
    const gone = files.filter((file) => !file.isMissing && !isHere(file) && !isUnknown(file));
    saveIsMissing(
      tx,
      back.map(({ id }) => id),
      false,
    );
    saveIsMissing(
      tx,
      gone.map(({ id }) => id),
      true,
    );

    updateSource(tx, sourceId, {
      isOffline: false,
      scannedAt: new Date(),
      skippedFiles: scan.skippedFiles,
    });
  });
};
