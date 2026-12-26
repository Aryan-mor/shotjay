import { createHash } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import type { PersonId } from "@packages/db/faces/face-schema";
import { listNamedPeople, listPersonFaces } from "@packages/db/faces/query";
import type { FileId } from "@packages/db/files/file-schema";
import { findFileWithProfile } from "@packages/db/files/query";
import { faceSampleSchema } from "@packages/film/face-sample-schema";
import type { FaceSample } from "@packages/film/face-track";
import { tableFolderOf } from "@packages/media/picture/work-folder";
import type { CoreContext } from "../define-command";
import { readForFaces } from "../indexing/read-anywhere";
import { sizeOf } from "../indexing/steps";
import { FOLLOW_FACES } from "../indexing/tasks";
import { cacheFolder, filmTrackFolder } from "../library/library-paths";
import { isReady } from "../previews/preview-cache";

type Context = Pick<CoreContext, "db" | "folder" | "models" | "worker">;

/** So many good faces of a person are enough to know the person again. */
const FACES_PER_PERSON = 40;
const SHARP_ENOUGH = 100;
/** Changes when faces are followed in another way, so that saved tracks are made again. */
const VERSION = 1;

/** The name of a part, which is the same for the same content. */
export const partName = (content: unknown): string =>
  createHash("sha256").update(JSON.stringify(content)).digest("hex").slice(0, 32);

/** The best faces from different files, so that all kinds of light are among them. */
const bestFaces = (db: Context["db"], id: PersonId) => {
  const rank = ({ score, sharpness, side }: ReturnType<typeof listPersonFaces>[number]): number =>
    score * side * Math.min(sharpness + 1, SHARP_ENOUGH);
  const files = new Set<FileId>();
  return listPersonFaces(db, id)
    .toSorted((one, other) => rank(other) - rank(one))
    .filter(({ fileId }) => {
      const isNew = !files.has(fileId);
      files.add(fileId);
      return isNew;
    })
    .slice(0, FACES_PER_PERSON);
};

interface Stretch {
  fileId: FileId;
  /** In seconds. */
  seconds: number;
  start: number;
}

/** Finds the faces in stretches of files. All named people are looked for, to tell them apart. */
export const createFaceFollower = ({ db, folder, models, worker }: Context) => {
  const people = listNamedPeople(db).map(({ id }) => ({ faces: bestFaces(db, id), id }));
  const known = people.map(({ faces, id }) => [id, faces.map((face) => face.id)]);

  /** The user can delete all face data at any time, also while a film is made. */
  const areDeleted = (): boolean => listNamedPeople(db).length === 0;

  return async ({ fileId, seconds, start }: Stretch): Promise<FaceSample[]> => {
    const file = findFileWithProfile(db, fileId);
    if (!file || people.length === 0 || areDeleted() || models.faces.state().status !== "ready") {
      return [];
    }
    const { fingerprint } = file;
    const tracks = filmTrackFolder(folder);
    const name = partName({ VERSION, fileId, fingerprint, known, seconds, start });
    const saved = path.join(tracks, `${name}.json`);
    if (await isReady(saved)) {
      return z.array(faceSampleSchema).parse(JSON.parse(await readFile(saved, "utf8")));
    }
    const samples = await readForFaces(db, file, (place, source) =>
      worker.ask(FOLLOW_FACES, {
        ...sizeOf(place),
        file: source,
        kind: file.kind,
        model: models.faces.folder,
        people: people.map(({ faces, id }) => ({ id, vectors: faces.map(({ vector }) => vector) })),
        profile: file.profile ?? "normal",
        seconds,
        start,
        tableFolder: tableFolderOf(cacheFolder(folder)),
      }),
    );
    await mkdir(tracks, { recursive: true });
    await writeFile(saved, JSON.stringify(samples));
    if (areDeleted()) {
      await rm(tracks, { force: true, maxRetries: 3, recursive: true });
      return [];
    }
    return samples;
  };
};

export type FaceFollower = ReturnType<typeof createFaceFollower>;
