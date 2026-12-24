import type { Database } from "@packages/db/database";
import type { MomentId } from "@packages/db/moments/moment-schema";
import {
  findMoment,
  listCandidates,
  type Candidate,
  type MomentFilter,
} from "@packages/db/moments/query";
import type { ModelStore } from "@packages/vision/model/model-store";
import { add, mean, normalize, unpack } from "@packages/vision/vectors/vectors";
import { EMBED_PHOTO } from "../indexing/tasks";
import { WorkerModelError, type Worker } from "../indexing/worker";
import { createLabeler } from "./find-labels";
import { GENERAL_SENTENCES } from "./general-sentences";
import { ALL_MOODS, phrasesOf, type Mood } from "./moods";
import { createNameMatch } from "./name-match";
import { rate, spreadOut, takeBest, type Found, type Ranked } from "./rank";
import { readQuery, type Language, type Query } from "./read-query";
import type { SearchIn } from "./search-in";
import { createSentences } from "./sentences";
import { createSpeechMatch } from "./speech-match";
import { createVectorIndex, type Match } from "./vector-index";

/** Nobody looks through more, and what comes later fits badly. */
export const MOST_RESULTS = 200;

type Matches = Map<MomentId, Match> | undefined;

interface SearchParts {
  db: Database;
  model: ModelStore;
  worker: Worker;
}

interface TextSearch {
  filter: MomentFilter;
  searchIn: readonly SearchIn[];
  text: string;
  /** Words for a mood count as a mood, not as a part of the sentence. */
  withMoods: boolean;
}

export type Search = ReturnType<typeof createSearch>;

const isRanked = (item: Ranked | undefined): item is Ranked => item !== undefined;

const toFound = (ranked: readonly Ranked[]): Found[] =>
  ranked.map(({ id, reasons, said }) => ({ id, reasons, ...(said !== undefined && { said }) }));

/** Finds moments by what they show, what is said in them and the names of their files. */
export const createSearch = ({ db, model, worker }: SearchParts) => {
  const index = createVectorIndex(db);
  const sentences = createSentences(worker, model.folder);

  const compare = async (vector: Promise<Float32Array>, language: Language): Promise<Matches> => {
    if (language === "other") {
      return index.compare(await vector);
    }
    const [wanted, general] = await Promise.all([
      vector,
      sentences.meanOf(GENERAL_SENTENCES[language]),
    ]);
    return index.compare(add(wanted, general, -1));
  };

  const compareMoods = (moods: readonly Mood[]): Promise<Matches> => {
    const phrases = Promise.all(moods.map((mood) => sentences.meanOf(phrasesOf(mood))));
    return compare(phrases.then(mean), "en");
  };

  /** Without a working model there is no answer, but names can still be searched. */
  const withModel = async <Value>(use: () => Promise<Value>): Promise<undefined | Value> => {
    if (model.state().status !== "ready") {
      return undefined;
    }
    try {
      return await use();
    } catch (error) {
      if (!(error instanceof WorkerModelError)) {
        throw error;
      }
      model.reject(error.message);
      return undefined;
    }
  };

  const lookAtPictures = async ({ language, moods, sentence }: Query) => {
    const [mood, picture] = await Promise.all([
      moods.length > 0 ? compareMoods(moods) : undefined,
      sentence ? compare(sentences.encode(sentence), language) : undefined,
    ]);
    return { mood, picture };
  };

  /** The moments whose pictures are closest to a vector. */
  const closestTo = (vector: Float32Array, filter: MomentFilter, except?: MomentId): Found[] => {
    const matches = index.compare(vector);
    const ranked = listCandidates(db, filter)
      .filter((candidate) => candidate.id !== except)
      .map((candidate) =>
        rate(candidate, { mood: undefined, name: undefined, picture: matches.get(candidate.id) }),
      )
      .filter(isRanked);
    return toFound(takeBest(ranked, MOST_RESULTS));
  };

  return {
    /** Nothing as long as the model is not there. */
    byPicture: async (file: string, filter: MomentFilter): Promise<Found[]> => {
      const vector = await withModel(() => worker.ask(EMBED_PHOTO, { file, model: model.folder }));
      return vector ? closestTo(unpack(vector), filter) : [];
    },
    byText: async ({ filter, searchIn, text, withMoods }: TextSearch) => {
      const looks = searchIn.includes("picture");
      // A mood is something to see, so without the pictures its word is a word like any other.
      const query = readQuery(text, withMoods && looks);
      const seen = looks ? await withModel(() => lookAtPictures(query)) : undefined;
      const nameOf = createNameMatch(searchIn.includes("name") ? query.words : []);
      const spoken = createSpeechMatch(db, searchIn.includes("speech") ? query.words : []);
      const rateOne = (candidate: Candidate): Ranked | undefined =>
        rate(candidate, {
          mood: seen?.mood?.get(candidate.id),
          name: nameOf(candidate),
          picture: seen?.picture?.get(candidate.id),
          speech: spoken.get(candidate.id),
        });
      const ranked = listCandidates(db, filter).map(rateOne).filter(isRanked);
      return {
        found: toFound(spreadOut(takeBest(ranked, MOST_RESULTS))),
        moods: query.moods,
      };
    },
    index,
    labeler: createLabeler(sentences),
    /** Loads what the first search needs, so that it does not have to wait. */
    prepare: async (): Promise<void> => {
      await withModel(async () => {
        await Promise.all(Object.values(GENERAL_SENTENCES).map(sentences.meanOf));
        index.refresh();
        // One after the other, so that a search in between does not wait for all of them.
        for (const mood of ALL_MOODS) {
          await sentences.meanOf(phrasesOf(mood));
        }
      });
    },
    similarTo: (id: MomentId, filter: MomentFilter): Found[] => {
      const moment = findMoment(db, id);
      const vectors = moment ? index.vectorsOf(moment.fileId, id) : [];
      return vectors.length === 0 ? [] : closestTo(normalize(mean(vectors)), filter, id);
    },
  };
};
