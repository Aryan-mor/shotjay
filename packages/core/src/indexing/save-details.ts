import path from "node:path";
import type { Connection, Database } from "@packages/db/database";
import type { FileId } from "@packages/db/files/file-schema";
import { deleteFile, findFile, listTwins, updateFile } from "@packages/db/files/query";
import type { File } from "@packages/db/files/table";
import { CONTENT_STEPS } from "@packages/db/jobs/job-schema";
import { deleteJobs, finishJob } from "@packages/db/jobs/query";
import { findSource } from "@packages/db/sources/query";
import { deleteSpeech } from "@packages/db/speech/query";
import type { FileDetails } from "@packages/media/identify/file-details";
import { whereabouts } from "./whereabouts";

const isGone = async (db: Database, file: File): Promise<boolean> => {
  const source = findSource(db, file.sourceId);
  if (file.isMissing || !source) {
    return file.isMissing;
  }
  return (
    (await whereabouts(source.path, path.join(source.path, file.folder, file.name))) === "gone"
  );
};

/** The file under its old place, if this one was moved or renamed. A copy has its twin still there. */
const findMoved = async (
  db: Database,
  id: FileId,
  { fingerprint }: FileDetails,
): Promise<File | undefined> => {
  for (const twin of listTwins(db, id, fingerprint)) {
    if (await isGone(db, twin)) {
      return twin;
    }
  }
  return undefined;
};

/** Another file with the same content can have taken its place in the meantime. */
const isStillThere = (db: Connection, file: File): boolean => {
  const now = findFile(db, file.id);
  return now?.sourceId === file.sourceId && now.folder === file.folder && now.name === file.name;
};

/** Moments that were found in the old content do not fit the new one. */
const saveContent = (db: Connection, file: File, details: FileDetails): void => {
  updateFile(db, file.id, details);
  finishJob(db, file.id, "identify");
  if (file.fingerprint !== details.fingerprint) {
    deleteJobs(db, file.id, CONTENT_STEPS);
    deleteSpeech(db, file.id);
  }
};

/** Saves what a file is. A moved file keeps its first id, and with it everything the user did. */
export const saveDetails = async (
  db: Database,
  id: FileId,
  details: FileDetails,
): Promise<void> => {
  const moved = await findMoved(db, id, details);
  db.transaction((tx) => {
    const file = findFile(tx, id);
    if (!file) {
      return;
    }
    if (!moved || !isStillThere(tx, moved)) {
      saveContent(tx, file, details);
      return;
    }
    const { folder, isMissing, kind, modifiedAt, name, size, sourceId } = file;
    deleteFile(tx, id);
    updateFile(tx, moved.id, {
      ...details,
      folder,
      isMissing,
      kind,
      modifiedAt,
      name,
      size,
      sourceId,
    });
    finishJob(tx, moved.id, "identify");
  });
};
