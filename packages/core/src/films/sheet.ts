import { readFile } from "node:fs/promises";
import path from "node:path";
import type { FilmId } from "@packages/db/films/film-schema";
import { toTimeline, type TimedShot } from "@packages/film/timeline";
import { withWorkFolder } from "@packages/media/picture/work-folder";
import type { CoreContext } from "../define-command";
import { FILM_SHEET } from "../indexing/tasks";
import { cacheFolder, draftFile } from "../library/library-paths";
import { findPlanParts, getFilm } from "./film-parts";
import type { LabelledPicture } from "./look-closer";

const SHOTS_PER_SHEET = 25;

const shotsOfDraft = (context: CoreContext, id: FilmId): TimedShot[] => {
  const { draft } = getFilm(context, id);
  const parts = draft === null ? undefined : findPlanParts(context, id, draft);
  if (!parts) {
    throw new Error("Make a draft first");
  }
  return toTimeline(parts.plan, parts.facts.songs).shots;
};

const pagesOf = (shots: readonly TimedShot[]): number => Math.ceil(shots.length / SHOTS_PER_SHEET);

const draw = async (
  { folder, worker }: CoreContext,
  id: FilmId,
  shots: readonly TimedShot[],
  page: number,
): Promise<LabelledPicture> => {
  const part = shots.slice((page - 1) * SHOTS_PER_SHEET, page * SHOTS_PER_SHEET);
  return withWorkFolder(cacheFolder(folder), async (work) => {
    const target = path.join(work, "sheet.jpg");
    await worker.ask(FILM_SHEET, {
      frames: part.map(({ end, start }) => Math.floor((start + end) / 2)),
      target,
      video: draftFile(folder, id),
    });
    const names = part.map(({ shot }) => shot.id).join(" ");
    return {
      id: `Page ${page} of ${pagesOf(shots)}, five in a row: ${names}`,
      jpeg: await readFile(target, "base64"),
    };
  });
};

/** One picture of each shot of the draft. */
export const drawSheet = async (
  context: CoreContext,
  id: FilmId,
  page: number,
): Promise<LabelledPicture> => {
  const shots = shotsOfDraft(context, id);
  if (page > pagesOf(shots)) {
    throw new Error("The film has no more shots");
  }
  return draw(context, id, shots, page);
};

export const drawSheets = async (context: CoreContext, id: FilmId): Promise<LabelledPicture[]> => {
  const shots = shotsOfDraft(context, id);
  const sheets: LabelledPicture[] = [];
  for (let page = 1; page <= pagesOf(shots); page += 1) {
    sheets.push(await draw(context, id, shots, page));
  }
  return sheets;
};
