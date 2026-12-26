import path from "node:path";
import type { FilmId } from "@packages/db/films/film-schema";
import { updateFilm } from "@packages/db/films/query";
import type { Film } from "@packages/db/films/table";
import { RECIPES } from "@packages/film/recipes/recipes";
import { withWorkFolder } from "@packages/media/picture/work-folder";
import type { CoreContext } from "../define-command";
import { FIND_SONGS } from "../indexing/tasks";
import { cacheFolder, draftFile, exportFolder } from "../library/library-paths";
import { copyExport } from "../reels/write-export";
import { addSongLink } from "../songs/add-song";
import type { FilmWork } from "./film-jobs";
import { readFilmParts, readPlanParts } from "./film-parts";
import { renderFilm, type Output } from "./render-film";

/** Shorter ones are often only a sample, and longer ones a whole album. */
const SONG_SECONDS = { least: 60, most: 480 };
const SONGS_FOUND = 8;

/** Takes the first song of a search that is as long as a song. */
export const findSongFor = async (
  context: CoreContext,
  id: FilmId,
  words: string,
): Promise<void> => {
  const { db, worker } = context;
  const { film } = readFilmParts(context, id);
  const found = await worker.ask(FIND_SONGS, { count: SONGS_FOUND, words });
  const song = found.find(
    ({ seconds }) =>
      seconds !== null &&
      seconds >= Math.max(SONG_SECONDS.least, film.seconds) &&
      seconds <= SONG_SECONDS.most,
  );
  if (!song) {
    throw new Error(`YouTube has no fitting song for "${words}"`);
  }
  const songId = await addSongLink(context, song.link);
  updateFilm(db, id, { songs: [...film.songs, songId] });
};

export const searchWordsFor = (genre: keyof typeof RECIPES): string => RECIPES[genre].songSearch;

/** A quick, small version of the newest plan. */
export const makeDraft = async (
  context: CoreContext,
  id: FilmId,
  work: FilmWork,
): Promise<void> => {
  const { db, folder } = context;
  const { plan, version, ...parts } = readPlanParts(context, id);
  work.step("Making the draft");
  const notes = await renderFilm(
    context,
    parts,
    {
      outputs: [{ hasText: true, quality: "draft", target: draftFile(folder, id) }],
      plan,
      size: "draft",
    },
    work,
  );
  updateFilm(db, id, { draft: version, notes });
};

export interface Finish {
  /** Also a smaller file for a phone. */
  forPhone: boolean;
  /** Also a version without any words in the picture. */
  withoutText: boolean;
}

const outputsOf = (
  { name }: Film,
  { forPhone, withoutText }: Finish,
  folder: string,
): (Output & { name: string })[] => {
  const file = (target: string): string => path.join(folder, target);
  const film = { hasText: true, name, quality: "final", target: file("film.mp4") } as const;
  const plain = {
    hasText: false,
    name: `${name} without text`,
    quality: "final",
    target: file("plain.mp4"),
  } as const;
  const phone = {
    hasText: true,
    name: `${name} phone`,
    quality: "phone",
    target: file("phone.mp4"),
  } as const;
  return [film, ...(withoutText ? [plain] : []), ...(forPhone ? [phone] : [])];
};

/** The film in full quality, as new files in the exports folder. */
export const finishFilm = async (
  context: CoreContext,
  id: FilmId,
  finish: Finish,
  work: FilmWork,
): Promise<void> => {
  const { db, folder } = context;
  const { plan, ...parts } = readPlanParts(context, id);
  await withWorkFolder(cacheFolder(folder), async (temporary) => {
    const outputs = outputsOf(parts.film, finish, temporary);
    work.step("Making the film");
    const notes = await renderFilm(context, parts, { outputs, plan, size: "final" }, work);
    const exports = new Set(parts.film.exports);
    for (const { name, target } of outputs) {
      work.check();
      exports.add(await copyExport(exportFolder(folder), name, "mp4", target));
      updateFilm(db, id, { exports: [...exports], notes });
    }
  });
};
