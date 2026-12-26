import { z } from "zod";
import { fileIdSchema, millisecondsSchema } from "@packages/db/files/file-schema";
import { findLook, saveLook, updateFilm } from "@packages/db/films/query";
import type { FileLook } from "@packages/db/films/table";
import type { Candidate } from "@packages/film/candidate";
import { readJsonAnswer } from "@packages/services/json-answer";
import type { CoreContext } from "../define-command";
import type { FilmWork } from "./film-jobs";
import type { FilmModel } from "./film-models";
import type { FilmParts } from "./film-parts";
import { lookCloser, type LabelledPicture } from "./look-closer";

/** The best ones. The others still have the words that found them. */
const MOST_DESCRIBED = 72;
const AT_ONCE = 6;
const LONGEST_WORDS = 300;

const RULES = `You see strips of pictures from footage. Each strip shows one moment from left to right, and the label says its name and the seconds of the pictures.
Describe each one for a film director who cannot see it, in one line of at most 30 words: who does what, the expression, the light, how near the camera is, and from which second to which it is best. Name what spoils it: blur, a blocked view, a person of the camera crew, an unlucky gesture or face.
Do not guess who people are. Answer only with JSON, such as {"c001": "A bride laughs ...", "c002": "..."}`;

const answerSchema = z.record(z.string(), z.string());

const readWords = (answer: string): Partial<Record<string, string>> =>
  answerSchema.safeParse(readJsonAnswer(answer)).data ?? {};

type LookKey = Omit<FileLook, "words">;

const keyOf = ({ end, fileId, people, start }: Candidate, model: string): LookKey => ({
  end: millisecondsSchema.parse(end),
  fileId: fileIdSchema.parse(fileId),
  model,
  people: people.join(" "),
  start: millisecondsSchema.parse(start),
});

/** Has a model say what the best moments show. What it said once about a moment is kept. */
export const describeMoments = async (
  context: CoreContext,
  parts: FilmParts,
  eyes: FilmModel,
  work: FilmWork,
): Promise<void> => {
  const { db } = context;
  const { film } = parts;
  const wordsFor = (one: Candidate): string =>
    one.seen === "" ? (findLook(db, keyOf(one, eyes.name)) ?? "") : one.seen;
  const seen = new Map(film.candidates.map((one) => [one.id, wordsFor(one)]));
  const save = (): void => {
    const candidates = film.candidates.map((one) => ({ ...one, seen: seen.get(one.id) ?? "" }));
    updateFilm(db, film.id, { candidates });
  };
  const missing = film.candidates.slice(0, MOST_DESCRIBED).filter(({ id }) => !seen.get(id));
  for (let index = 0; index < missing.length; index += AT_ONCE) {
    const group = missing.slice(index, index + AT_ONCE);
    const strips: LabelledPicture[] = [];
    for (const candidate of group) {
      work.check();
      strips.push(await lookCloser(context, parts, candidate, { from: 0, seconds: Infinity }));
    }
    const pictures = strips.map(({ id, jpeg }) => ({ jpeg, label: id }));
    const words = readWords(
      await eyes.ask({
        rules: RULES,
        turns: [{ pictures, role: "user", text: "Describe these." }],
      }),
    );
    for (const candidate of group) {
      const said = words[candidate.id]?.trim().slice(0, LONGEST_WORDS);
      if (said) {
        seen.set(candidate.id, said);
        saveLook(db, { ...keyOf(candidate, eyes.name), words: said });
      }
    }
    save();
    work.report((index + group.length) / missing.length);
  }
  save();
};
