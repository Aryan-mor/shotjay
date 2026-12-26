import path from "node:path";
import type { FileId, Milliseconds } from "@packages/db/files/file-schema";
import type { FilmId } from "@packages/db/films/film-schema";
import type { PictureSet } from "@packages/db/moments/moment-schema";
import type { SongId } from "@packages/db/songs/song-schema";

/** Everything in it can be made again. */
export const cacheFolder = (library: string): string => path.join(library, "cache");

export const previewFolder = (library: string): string =>
  path.join(cacheFolder(library), "previews");

/** Thumbnails are at `thumbs/<file>/<picture set>/<milliseconds>.jpg`. */
export const pictureFolder = (library: string): string => path.join(library, "thumbs");

export const filePictureFolder = (library: string, id: FileId): string =>
  path.join(pictureFolder(library), id);

export const pictureFile = (
  library: string,
  id: FileId,
  set: PictureSet,
  at: Milliseconds,
): string => path.join(filePictureFolder(library, id), set, `${at}.jpg`);

/** Small pictures of faces are at `faces/<file>/<face>.jpg`, so that all can be deleted. */
export const faceFolder = (library: string): string => path.join(library, "faces");

export const fileFaceFolder = (library: string, id: FileId): string =>
  path.join(faceFolder(library), id);

/** Where exported reels go. Nothing in it is deleted by the app. */
export const exportFolder = (library: string): string => path.join(library, "exports");

/** Music that the user added. It is not made again, so it is outside of the cache. */
export const songFolder = (library: string): string => path.join(library, "songs");

export const songFile = (library: string, id: SongId): string =>
  path.join(songFolder(library), `${id}.flac`);

export const filmCacheFolder = (library: string): string =>
  path.join(cacheFolder(library), "films");

/** Where faces are in stretches that films use. It is face data, so it goes with all the other. */
export const filmTrackFolder = (library: string): string =>
  path.join(filmCacheFolder(library), "tracks");

/** Shots and sounds of all films, by what they were made from. */
export const filmPartFolder = (library: string): string =>
  path.join(filmCacheFolder(library), "parts");

export const draftFile = (library: string, id: FilmId): string =>
  path.join(filmCacheFolder(library), `${id}.mp4`);
