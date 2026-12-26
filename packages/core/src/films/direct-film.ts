import { z } from "zod";
import type { FilmId } from "@packages/db/films/film-schema";
import { updateFilm } from "@packages/db/films/query";
import { directorRules, filmBrief } from "@packages/film/director-brief";
import { makeMontage } from "@packages/film/montage";
import type { FilmPlan } from "@packages/film/plan-schema";
import { RECIPES } from "@packages/film/recipes/recipes";
import { readJsonAnswer } from "@packages/services/json-answer";
import type { Turn } from "@packages/services/question";
import type { CoreContext } from "../define-command";
import { describeMoments } from "./describe-moments";
import type { FilmWork } from "./film-jobs";
import { readFilmModels, type FilmModel } from "./film-models";
import { getFilm, readFilmParts, readPlanParts, type FilmParts } from "./film-parts";
import { findSongFor, makeDraft, searchWordsFor } from "./film-work";
import { hideNames } from "./hide-names";
import {
  changePlan,
  findLockedShots,
  savePlan,
  shotChangeSchema,
  type SavedPlan,
} from "./save-plan";
import { drawSheets } from "./sheet";
import { findCandidates, joinCandidates } from "./shortlist";

/** The first answer and two repairs. */
const MOST_ANSWERS = 3;

const changeSchema = z.object({
  removed: z.array(z.string()).default([]),
  shots: z.array(shotChangeSchema).default([]),
});

const HOW_TO_CHANGE = `Answer only with JSON. For small changes: {"shots": [{"id": "s03", and only the fields that change}], "removed": ["s07"]}. For a new order or new shots: the whole new plan. When nothing should change: {"shots": [], "removed": []}`;

/** What the director reads about the film, the same for a service and for an agent. */
export const briefOf = ({ facts, film, songs }: FilmParts): string =>
  filmBrief({
    facts,
    recipe: RECIPES[film.genre],
    songs: songs.map(({ short, value }) => ({
      ...value,
      duration: value.duration / 1000,
      id: short,
    })),
    wish: film.wish,
  });

const saveAnswer = (context: CoreContext, parts: FilmParts, answer: string): SavedPlan => {
  const { id } = parts.film;
  const input = readJsonAnswer(answer);
  const change = changeSchema.safeParse(input).data;
  if (change && typeof input === "object" && input !== null && !("acts" in input)) {
    return change.shots.length + change.removed.length > 0
      ? changePlan(context, id, change, "service")
      : { problems: [], version: null };
  }
  return savePlan(context, id, input, "service", parts);
};

class NoPlanError extends Error {
  override name = "NoPlanError";
}

/** Asks until an answer has no problems. Returns whether there is a new plan. */
const askForPlan = async (
  context: CoreContext,
  parts: FilmParts,
  director: FilmModel,
  first: Turn,
): Promise<boolean> => {
  const turns = [{ ...first, text: hideNames(context, parts, first.text) }];
  for (let answers = 1; ; answers += 1) {
    const answer = await director.ask({ rules: directorRules(), turns });
    const { problems, version } = saveAnswer(context, parts, answer);
    if (problems.length === 0) {
      return version !== null;
    }
    const list = problems.map(({ problem, shot }) => `${shot || "plan"}: ${problem}`).join("\n");
    if (answers === MOST_ANSWERS) {
      throw new NoPlanError(`The director's plan cannot be filmed. ${list}`);
    }
    turns.push(
      { role: "assistant", text: answer || "Nothing" },
      { role: "user", text: `Repair these problems.\n${list}\n\n${HOW_TO_CHANGE}` },
    );
  }
};

const findWhatIsMissing = async (
  context: CoreContext,
  id: FilmId,
  work: FilmWork,
): Promise<void> => {
  const parts = readFilmParts(context, id);
  const { film } = parts;
  if (film.candidates.length === 0) {
    work.step("Looking for moments");
    const candidates = joinCandidates([], await findCandidates(context, parts));
    if (candidates.length === 0) {
      throw new Error("Nothing in the footage fits this film. Choose other people or folders.");
    }
    updateFilm(context.db, id, { candidates });
  }
  if (film.songs.length === 0 && film.usesYouTube) {
    work.step("Looking for a song");
    await findSongFor(context, id, searchWordsFor(film.genre));
  }
};

const withoutModel = ({ facts, film, songs }: FilmParts): FilmPlan => {
  const [song] = songs;
  const songFacts = song && facts.songs[song.short];
  return makeMontage({
    candidates: facts.candidates,
    people: facts.people,
    recipe: RECIPES[film.genre],
    seconds: film.seconds,
    song: songFacts && { drop: song.value.rises[0] ?? 0, facts: songFacts, id: song.short },
    title: film.name,
  });
};

const saveMontage = (context: CoreContext, id: FilmId): void => {
  const { problems } = savePlan(context, id, withoutModel(readFilmParts(context, id)), "app");
  const [first] = problems;
  if (first) {
    throw new Error(
      `There is not enough footage for this film. Make it shorter, or choose other people or folders. ${first.shot} ${first.problem}`,
    );
  }
};

/** Shows the draft to the director. Returns whether the plan changed. */
const criticize = async (
  context: CoreContext,
  id: FilmId,
  director: FilmModel,
): Promise<boolean> => {
  const pictures = await drawSheets(context, id);
  const { plan, ...parts } = readPlanParts(context, id);
  return askForPlan(context, parts, director, {
    pictures: pictures.map(({ id: label, jpeg }) => ({ jpeg, label })),
    role: "user",
    text: `${briefOf(parts)}\n\n## Your plan\n${JSON.stringify(plan)}\n\n## Your work now\nThe pictures show the middle of each shot of your draft. Look for what a strict viewer sees: cut heads, blur, the same picture twice, the camera crew, an unlucky gesture, words over a face, a weak beginning or end. Change only what is worth it.\n${HOW_TO_CHANGE}`,
  });
};

const WITHOUT_DIRECTOR =
  "The model could not write a plan that works, so Shotjay chose the shots without it. Try a stronger model.";

/** False when the model is too weak for it. A film without its ideas is better than none. */
const planWithModel = async (
  context: CoreContext,
  id: FilmId,
  director: FilmModel,
): Promise<boolean> => {
  const parts = readFilmParts(context, id);
  const locked = findLockedShots(context, parts);
  const wish =
    locked.length > 0
      ? `\n\nThe user locked these shots. Your plan has all of them, without any change: ${JSON.stringify(locked)}`
      : "";
  try {
    return await askForPlan(context, parts, director, {
      role: "user",
      text: `${briefOf(parts)}${wish}\n\nAnswer only with the JSON of the plan.`,
    });
  } catch (error) {
    if (error instanceof NoPlanError) {
      return false;
    }
    throw error;
  }
};

/** Makes a plan and its draft, with the model of the user or without any. */
export const directFilm = async (
  context: CoreContext,
  id: FilmId,
  work: FilmWork,
): Promise<void> => {
  await findWhatIsMissing(context, id, work);
  const { director, eyes } = await readFilmModels(context, id, work);
  if (!director) {
    work.step("Choosing the shots");
    saveMontage(context, id);
    await makeDraft(context, id, work);
    return;
  }
  if (eyes) {
    work.step("Looking at the moments");
    await describeMoments(context, readFilmParts(context, id), eyes, work);
  }
  work.step("Writing the plan");
  if (!(await planWithModel(context, id, director))) {
    saveMontage(context, id);
    await makeDraft(context, id, work);
    const { notes } = getFilm(context, id);
    updateFilm(context.db, id, { notes: [WITHOUT_DIRECTOR, ...notes] });
    return;
  }
  await makeDraft(context, id, work);
  if (director.seesPictures) {
    work.step("Checking the draft");
    if (await criticize(context, id, director)) {
      await makeDraft(context, id, work);
    }
  }
};

/** Changes the plan as the user says it in words, and makes the draft again. */
export const redirectFilm = async (
  context: CoreContext,
  id: FilmId,
  request: string,
  work: FilmWork,
): Promise<void> => {
  const { director } = await readFilmModels(context, id, work);
  if (!director) {
    throw new Error("Choose a model for the director in the settings first");
  }
  work.step("Changing the plan");
  const { plan, ...parts } = readPlanParts(context, id);
  const isNew = await askForPlan(context, parts, director, {
    role: "user",
    text: `${briefOf(parts)}\n\n## The plan now\n${JSON.stringify(plan)}\n\n## What the user wants to change\n${request}\n\n${HOW_TO_CHANGE}`,
  });
  if (isNew) {
    await makeDraft(context, id, work);
  }
};
