import { randomUUID } from "node:crypto";
import { access, mkdir, rename } from "node:fs/promises";
import path from "node:path";
import { youtubeLink } from "@packages/audio/youtube-link";
import { millisecondsSchema } from "@packages/db/files/file-schema";
import { findSongByLink, insertSong } from "@packages/db/songs/query";
import { songIdSchema, type SongId, type SongOrigin } from "@packages/db/songs/song-schema";
import { withWorkFolder } from "@packages/media/picture/work-folder";
import type { CoreContext } from "../define-command";
import { DOWNLOAD_SONG, READ_SONG } from "../indexing/tasks";
import { cacheFolder, songFile, songFolder } from "../library/library-paths";

type SongContext = Pick<CoreContext, "db" | "folder" | "worker">;

interface NewSong {
  file: string;
  link: null | string;
  origin: SongOrigin;
  title: string;
}

const saveSong = async (
  { db, folder, worker }: SongContext,
  work: string,
  { file, link, origin, title }: NewSong,
): Promise<SongId> => {
  const id = songIdSchema.parse(randomUUID());
  const target = path.join(work, "song.flac");
  const { duration, ...facts } = await worker.ask(READ_SONG, { file, target, work });
  await mkdir(songFolder(folder), { recursive: true });
  await rename(target, songFile(folder, id));
  insertSong(db, {
    ...facts,
    createdAt: new Date(),
    duration: millisecondsSchema.parse(Math.round(duration * 1000)),
    id,
    link,
    origin,
    title,
  });
  return id;
};

/** Copies the sound of a file into the library. The file itself stays as it is. */
export const addSongFile = async (context: SongContext, file: string): Promise<SongId> => {
  try {
    await access(file);
  } catch {
    throw new Error("This song cannot be read");
  }
  return withWorkFolder(cacheFolder(context.folder), (work) =>
    saveSong(context, work, { file, link: null, origin: "file", title: path.parse(file).name }),
  );
};

/** Downloads a song from YouTube, or finds the one that was downloaded before. */
export const addSongLink = async (context: SongContext, address: string): Promise<SongId> => {
  const link = youtubeLink(address);
  const known = findSongByLink(context.db, link);
  if (known) {
    return known.id;
  }
  return withWorkFolder(cacheFolder(context.folder), async (work) => {
    const folder = path.join(work, "download");
    await mkdir(folder);
    const { file, title } = await context.worker.ask(DOWNLOAD_SONG, { folder, link });
    return saveSong(context, work, { file, link, origin: "youtube", title });
  });
};
