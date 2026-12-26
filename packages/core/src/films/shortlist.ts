import { listPeopleIn } from "@packages/db/faces/query";
import type { MediaKind } from "@packages/db/files/file-schema";
import { findFile } from "@packages/db/files/query";
import type { MomentId } from "@packages/db/moments/moment-schema";
import { readMoments, type MomentDetails } from "@packages/db/moments/query";
import type { Candidate } from "@packages/film/candidate";
import { RECIPES } from "@packages/film/recipes/recipes";
import type { CoreContext } from "../define-command";
import { framesPerSecond } from "../estimate/costs";
import type { FilmParts } from "./film-parts";

type Context = Pick<CoreContext, "db" | "search">;

/** A director reads all of them, so more would cost more and not help. */
const MOST_CANDIDATES = 160;
const TAKEN_PER_SEARCH = { photo: 6, video: 10 } as const;
/** Pictures of one minute mostly show the same pose. */
const MOST_PER_MINUTE = 2;
/** From one file, which often shows the same thing again and again. */
const MOST_PER_FILE = 6;
const READ_AT_ONCE = 200;

interface Finding {
  acts: Set<string>;
  hits: number;
  why: string;
}

const pad = (value: number): string => String(value).padStart(2, "0");

const toDay = (date: Date | null): null | string =>
  date &&
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;

const readAll = ({ db }: Context, ids: readonly MomentId[]): MomentDetails[] =>
  Array.from({ length: Math.ceil(ids.length / READ_AT_ONCE) }, (_, part) =>
    readMoments(db, ids.slice(part * READ_AT_ONCE, (part + 1) * READ_AT_ONCE)),
  ).flat();

const newId = (candidates: readonly Candidate[], index: number): string => {
  const last = Math.max(0, ...candidates.map(({ id }) => Number(id.slice(1))));
  return `c${String(last + index + 1).padStart(3, "0")}`;
};

export type NewCandidate = Omit<Candidate, "id">;

const toCandidate = (
  { db }: Context,
  { people }: FilmParts,
  moment: MomentDetails,
  { acts, why }: Pick<Finding, "acts" | "why">,
): NewCandidate => {
  const seen = new Set(listPeopleIn(db, moment.fileId, moment).map(({ id }) => id));
  return {
    acts: [...acts],
    day: toDay(moment.capturedAt),
    end: moment.end,
    fileId: moment.fileId,
    isFavorite: moment.isFavorite,
    kind: moment.kind,
    people: people.filter(({ value }) => seen.has(value)).map(({ short }) => short),
    quality: moment.quality,
    rate:
      moment.kind === "photo" ? 0 : framesPerSecond(findFile(db, moment.fileId)?.frameRate ?? null),
    seen: "",
    start: moment.start,
    why,
  };
};

export const isSame = (one: NewCandidate, other: NewCandidate): boolean =>
  one.fileId === other.fileId && one.start === other.start && one.end === other.end;

export const joinPeople = (some: readonly string[], others: readonly string[]): string[] =>
  [...new Set([...some, ...others])].toSorted();

/** Adds what is new. What was there keeps its short name, because plans use it. */
export const joinCandidates = (
  before: readonly Candidate[],
  found: readonly NewCandidate[],
): Candidate[] => {
  const kept = before.map((candidate) => {
    const again = found.find((one) => isSame(one, candidate));
    return again
      ? {
          ...candidate,
          ...again,
          acts: [...new Set([...candidate.acts, ...again.acts])],
          people: joinPeople(candidate.people, again.people),
          seen: candidate.seen,
        }
      : candidate;
  });
  const added = found.filter((one) => !before.some((candidate) => isSame(one, candidate)));
  return [
    ...kept,
    ...added.map((candidate, index) => ({ ...candidate, id: newId(before, index) })),
  ];
};

/** Lets only the first few with the same key through. */
const atMost = <Value>(most: number, keyOf: (value: Value) => string) => {
  const counts = new Map<string, number>();
  return (value: Value): boolean => {
    const key = keyOf(value);
    const count = (counts.get(key) ?? 0) + 1;
    counts.set(key, count);
    return count <= most;
  };
};

/** Everybody together first, then each person alone. Without people, everything. */
const groupsOf = ({ people }: FilmParts): FilmParts["people"][] =>
  people.length > 1 ? [people, ...people.map((person) => [person])] : [people];

/** Looks for each act of the genre in the footage, only with the search on this computer. */
export const findCandidates = async (
  context: Context,
  parts: FilmParts,
): Promise<NewCandidate[]> => {
  const { film } = parts;
  const findings = new Map<MomentId, Finding>();
  for (const { name, search } of RECIPES[film.genre].acts) {
    for (const [group, words, kind] of groupsOf(parts).flatMap((one) =>
      search.flatMap((text) => [[one, text, "video"] as const, [one, text, "photo"] as const]),
    )) {
      const { found } = await context.search.byText({
        filter: { folders: film.folders, kind, people: group.map(({ value }) => value) },
        searchIn: ["picture"],
        text: words,
        withMoods: false,
      });
      for (const { id } of found.slice(0, TAKEN_PER_SEARCH[kind])) {
        const finding = findings.get(id) ?? { acts: new Set(), hits: 0, why: words };
        finding.acts.add(name);
        finding.hits += 1;
        findings.set(id, finding);
      }
    }
  }
  const rank = ({ id, isFavorite, quality }: MomentDetails): number =>
    (isFavorite ? 2 : 0) + (quality ?? 0.5) + 0.2 * (findings.get(id)?.hits ?? 0);
  return readAll(context, [...findings.keys()])
    .toSorted((one, other) => rank(other) - rank(one))
    .filter(atMost(MOST_PER_FILE, ({ fileId }) => fileId))
    .filter(
      atMost(
        MOST_PER_MINUTE,
        ({ capturedAt, fileId, kind }) => `${kind} ${toDay(capturedAt) ?? fileId}`,
      ),
    )
    .slice(0, MOST_CANDIDATES)
    .flatMap((moment) => {
      const finding = findings.get(moment.id);
      return finding ? [toCandidate(context, parts, moment, finding)] : [];
    });
};

interface FilmSearch {
  count: number;
  kind?: MediaKind | undefined;
  text: string;
  /** Short names of people who are all in it. */
  who: readonly string[];
}

/** What a director asks for, only from the folders of the film. */
export const searchCandidates = async (
  context: Context,
  parts: FilmParts,
  { count, kind, text, who }: FilmSearch,
): Promise<NewCandidate[]> => {
  const people = parts.people.filter(({ short }) => who.includes(short)).map(({ value }) => value);
  const { found } = await context.search.byText({
    filter: { folders: parts.film.folders, kind, people },
    searchIn: ["picture"],
    text,
    withMoods: false,
  });
  const ids = found.slice(0, count).map(({ id }) => id);
  return chosenCandidates(context, parts, ids, text);
};

/** Moments that somebody chose, with a word about why. */
export const chosenCandidates = (
  context: Context,
  parts: FilmParts,
  ids: readonly MomentId[],
  why: string,
): NewCandidate[] =>
  readAll(context, ids).map((moment) =>
    toCandidate(context, parts, moment, { acts: new Set(), why }),
  );
