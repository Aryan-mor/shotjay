import type { PersonId } from "@packages/db/faces/face-schema";
import { listNamedPeople } from "@packages/db/faces/query";
import type { FilmId } from "@packages/db/films/film-schema";
import { findFilm, findPlan } from "@packages/db/films/query";
import type { Film, PlanCast } from "@packages/db/films/table";
import { findSongs } from "@packages/db/songs/query";
import type { Song as SongRow } from "@packages/db/songs/table";
import type { FilmFacts } from "@packages/film/check-plan";
import type { FilmPlan } from "@packages/film/plan-schema";
import type { CoreContext } from "../define-command";

/** Somebody or something with the short name that plans use for it. */
interface Short<Value> {
  short: string;
  value: Value;
}

const withShortNames = <Value>(letter: string, values: readonly Value[]): Short<Value>[] =>
  values.map((value, index) => ({ short: `${letter}${index + 1}`, value }));

export interface FilmParts {
  facts: FilmFacts;
  film: Film;
  /** The names to write in the picture, by short name. A director only sees the short ones. */
  names: Record<string, string>;
  people: Short<PersonId>[];
  songs: Short<SongRow>[];
}

export const getFilm = ({ db }: Pick<CoreContext, "db">, id: FilmId): Film => {
  const film = findFilm(db, id);
  if (!film) {
    throw new Error("This film is no longer in the library");
  }
  return film;
};

const toParts = ({ db }: Pick<CoreContext, "db">, film: Film): FilmParts => {
  const named = new Map(listNamedPeople(db).map((person) => [person.id, person.name]));
  const people = withShortNames("P", film.people);
  const songs = withShortNames("S", findSongs(db, film.songs));
  return {
    facts: {
      candidates: film.candidates,
      people: people.map(({ short }) => short),
      seconds: film.seconds,
      songs: Object.fromEntries(
        songs.map(({ short, value: { beats, duration } }) => [
          short,
          { beats, duration: duration / 1000 },
        ]),
      ),
    },
    film,
    names: Object.fromEntries(people.map(({ short, value }) => [short, named.get(value) ?? ""])),
    people,
    songs,
  };
};

/** For a new plan: what the user has chosen now. */
export const readFilmParts = (context: Pick<CoreContext, "db">, id: FilmId): FilmParts =>
  toParts(context, getFilm(context, id));

/** Whether each short name still stands for the same. More can have been added. */
export const isStillTrue = (cast: PlanCast, film: PlanCast): boolean =>
  cast.people.every((id, index) => id === film.people[index]) &&
  cast.songs.every((id, index) => id === film.songs[index]) &&
  cast.candidates.every(({ fileId, id, start }, index) => {
    const now = film.candidates[index];
    return now?.id === id && now.fileId === fileId && now.start === start;
  });

export interface PlanParts extends FilmParts {
  plan: FilmPlan;
  version: number;
}

/** For a plan that is there: what its short names stood for when it was written. */
export const findPlanParts = (
  context: Pick<CoreContext, "db">,
  id: FilmId,
  version?: number,
): PlanParts | undefined => {
  const film = getFilm(context, id);
  const row = findPlan(context.db, id, version);
  if (!row) {
    return undefined;
  }
  const parts = toParts(context, isStillTrue(row.cast, film) ? film : { ...film, ...row.cast });
  return { ...parts, plan: row.plan, version: row.version };
};

export const readPlanParts = (context: Pick<CoreContext, "db">, id: FilmId): PlanParts => {
  const parts = findPlanParts(context, id);
  if (!parts) {
    throw new Error("This film has no plan yet");
  }
  return parts;
};
