import { and, desc, eq, sql } from "drizzle-orm";
import type { Connection } from "../database";
import type { FilmId } from "./film-schema";
import { fileLooks, filmPlans, films, type FileLook, type Film, type FilmPlanRow } from "./table";

export const listFilms = (db: Connection): Film[] =>
  db.select().from(films).orderBy(desc(films.createdAt)).all();

export const findFilm = (db: Connection, id: FilmId): Film | undefined =>
  db.select().from(films).where(eq(films.id, id)).get();

export const insertFilm = (db: Connection, film: typeof films.$inferInsert): void => {
  db.insert(films).values(film).run();
};

export const updateFilm = (
  db: Connection,
  id: FilmId,
  change: Partial<Omit<Film, "createdAt" | "id">>,
): void => {
  db.update(films).set(change).where(eq(films.id, id)).run();
};

export const addFilmCost = (db: Connection, id: FilmId, cost: number): void => {
  db.update(films)
    .set({ cost: sql`${films.cost} + ${cost}` })
    .where(eq(films.id, id))
    .run();
};

/** Films that were in work when the app was closed. */
export const stopWorkingFilms = (db: Connection, problem: string): void => {
  db.update(films).set({ problem, state: "failed" }).where(eq(films.state, "working")).run();
};

export const deleteFilm = (db: Connection, id: FilmId): void => {
  db.delete(films).where(eq(films.id, id)).run();
};

export const listPlans = (db: Connection, filmId: FilmId): FilmPlanRow[] =>
  db
    .select()
    .from(filmPlans)
    .where(eq(filmPlans.filmId, filmId))
    .orderBy(desc(filmPlans.version))
    .all();

/** The newest plan, or one version of it. */
export const findPlan = (
  db: Connection,
  filmId: FilmId,
  version?: number,
): FilmPlanRow | undefined =>
  db
    .select()
    .from(filmPlans)
    .where(
      and(
        eq(filmPlans.filmId, filmId),
        version === undefined ? undefined : eq(filmPlans.version, version),
      ),
    )
    .orderBy(desc(filmPlans.version))
    .get();

/** Returns the number of the new version. */
export const insertPlan = (
  db: Connection,
  { filmId, ...row }: Omit<FilmPlanRow, "createdAt" | "version">,
): number => {
  const version = (findPlan(db, filmId)?.version ?? 0) + 1;
  db.insert(filmPlans)
    .values({ ...row, createdAt: new Date(), filmId, version })
    .run();
  return version;
};

export const findLook = (
  db: Connection,
  { end, fileId, model, people, start }: Omit<FileLook, "words">,
): string | undefined =>
  db
    .select({ words: fileLooks.words })
    .from(fileLooks)
    .where(
      and(
        eq(fileLooks.fileId, fileId),
        eq(fileLooks.start, start),
        eq(fileLooks.end, end),
        eq(fileLooks.model, model),
        eq(fileLooks.people, people),
      ),
    )
    .get()?.words;

export const saveLook = (db: Connection, look: FileLook): void => {
  db.insert(fileLooks)
    .values(look)
    .onConflictDoUpdate({
      set: { words: look.words },
      target: [fileLooks.fileId, fileLooks.start, fileLooks.end, fileLooks.model, fileLooks.people],
    })
    .run();
};
