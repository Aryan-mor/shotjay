import { z } from "zod";
import type { FilmId, PlanAuthor } from "@packages/db/films/film-schema";
import { insertPlan } from "@packages/db/films/query";
import { checkPlan, fitSources, type PlanProblem } from "@packages/film/check-plan";
import { listShots, planSchema, shotSchema, type Shot } from "@packages/film/plan-schema";
import type { CoreContext } from "../define-command";
import {
  findPlanParts,
  isStillTrue,
  readFilmParts,
  readPlanParts,
  type FilmParts,
} from "./film-parts";

export interface SavedPlan {
  /** What has to change first. The plan is only saved when there is nothing. */
  problems: PlanProblem[];
  version: null | number;
}

/**
 * Checks a plan and saves it as a new version. Shots that the user locked stay as they are. Without
 * `parts`, the short names stand for what the user has chosen now.
 */
export const savePlan = (
  context: Pick<CoreContext, "db">,
  filmId: FilmId,
  input: unknown,
  author: PlanAuthor,
  parts: FilmParts = readFilmParts(context, filmId),
): SavedPlan => {
  const parsed = planSchema.safeParse(input);
  if (!parsed.success) {
    const problems = parsed.error.issues.map(({ message, path }) => ({
      problem: `${path.join(".")}: ${message}`,
      shot: "",
    }));
    return { problems, version: null };
  }
  const { facts, film } = parts;
  const plan = fitSources(parsed.data, facts);
  const problems = [
    ...checkPlan(plan, facts),
    ...(author === "agent" || author === "service"
      ? lockedProblems(findLockedShots(context, parts), listShots(plan))
      : []),
  ];
  if (problems.length > 0) {
    return { problems, version: null };
  }
  const { candidates, people, songs } = film;
  const cast = { candidates, people, songs };
  return { problems, version: insertPlan(context.db, { author, cast, filmId, plan }) };
};

/** Locked shots of the newest plan. After a change of the people or songs they mean nothing. */
export const findLockedShots = (
  context: Pick<CoreContext, "db">,
  { film }: Pick<FilmParts, "film">,
): Shot[] => {
  const before = findPlanParts(context, film.id);
  return before && isStillTrue(before.film, film)
    ? listShots(before.plan).filter(({ isLocked }) => isLocked)
    : [];
};

const lockedProblems = (locked: readonly Shot[], shots: readonly Shot[]): PlanProblem[] => {
  const now = new Map(shots.map((shot) => [shot.id, JSON.stringify(shot)]));
  return locked
    .filter((shot) => now.get(shot.id) !== JSON.stringify(shot))
    .map(({ id }) => ({ problem: "The user locked this shot. Keep it as it was.", shot: id }));
};

/** Only the fields that change, next to the id of the shot. */
export const shotChangeSchema = z.looseObject({ id: shotSchema.shape.id });

interface PlanChange {
  removed: readonly string[];
  shots: readonly z.output<typeof shotChangeSchema>[];
}

/** Changes some shots of the newest plan. */
export const changePlan = (
  context: Pick<CoreContext, "db">,
  filmId: FilmId,
  { removed, shots }: PlanChange,
  author: PlanAuthor,
): SavedPlan => {
  const { plan, ...parts } = readPlanParts(context, filmId);
  const known = new Set(listShots(plan).map(({ id }) => id));
  const unknown = [...shots.map(({ id }) => id), ...removed].find((id) => !known.has(id));
  if (unknown !== undefined) {
    throw new Error(`There is no shot ${unknown}`);
  }
  const changes = new Map(shots.map((shot) => [shot.id, shot]));
  const acts = plan.acts
    .map((act) => ({
      ...act,
      shots: act.shots
        .filter(({ id }) => !removed.includes(id))
        .map((shot) => ({ ...shot, ...changes.get(shot.id) })),
    }))
    .filter((act) => act.shots.length > 0);
  return savePlan(context, filmId, { ...plan, acts }, author, parts);
};
