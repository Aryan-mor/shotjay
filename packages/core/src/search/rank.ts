import type { MomentId } from "@packages/db/moments/moment-schema";
import type { Candidate } from "@packages/db/moments/query";
import { dot } from "@packages/vision/vectors/vectors";
import type { NameHit, NamePart } from "./name-match";
import type { Said, SpeechHit } from "./speech-match";
import type { Match } from "./vector-index";

/** Why a moment was found. */
export type Reason = "mood" | "person" | "picture" | "speech" | NamePart;

export interface Found {
  id: MomentId;
  reasons: Reason[];
  /** The sentence that was found. */
  said?: Said;
}

export interface Ranked extends Found {
  fileId: Candidate["fileId"];
  /** In standard deviations of the library. */
  points: number;
  vector: Float32Array | undefined;
}

/** Someone who types the name of a file wants that file, whatever the pictures show. */
const FILE_POINTS = 100;
const NAME_POINTS = 1.5;

/** A sentence that was typed in part goes above what only looks right. */
const PHRASE_POINTS = 50;
const SPOKEN_POINTS = 3;
/** One word can also describe a picture, so hearing it counts for little. */
const WORD_POINTS = 1;

const speechPoints = (hit: SpeechHit | undefined): number => {
  if (!hit) {
    return 0;
  }
  if (hit.isPhrase) {
    return PHRASE_POINTS;
  }
  return hit.words > 1 ? SPOKEN_POINTS : WORD_POINTS;
};

const pointsOf = ({ isSure, part }: NameHit): number =>
  isSure && part === "name" ? FILE_POINTS : NAME_POINTS;

/** Poor moments come later, but they stay: dark dancing can be all there is of a party. */
const FAIR_QUALITY = 0.4;
const POOR_POINTS = 2.5;

const poorness = (quality: null | number): number =>
  Math.max(FAIR_QUALITY - (quality ?? 1), 0) * POOR_POINTS;

interface Signals {
  mood: Match | undefined;
  name: NameHit | undefined;
  picture: Match | undefined;
  speech?: SpeechHit | undefined;
}

/** Everything that speaks for one moment. Undefined when nothing does. */
export const rate = (
  { fileId, id, quality }: Candidate,
  { mood, name, picture, speech }: Signals,
): Ranked | undefined => {
  if (!mood && !name && !picture && !speech) {
    return undefined;
  }
  const reasons: Reason[] = [];
  if (speech) {
    reasons.push("speech");
  }
  if (name) {
    reasons.push(name.part);
  }
  if (picture) {
    reasons.push("picture");
  }
  if (mood) {
    reasons.push("mood");
  }
  const points =
    (picture?.score ?? 0) +
    (mood?.score ?? 0) +
    (name ? pointsOf(name) : 0) +
    speechPoints(speech) -
    poorness(quality);
  const vector = (picture ?? mood)?.vector;
  return { fileId, id, points, reasons, vector, ...(speech && { said: speech.said }) };
};

const byPoints = (one: Ranked, other: Ranked): number => other.points - one.points;

/** Two pictures above this look the same to a person at first sight. */
const SAME = 0.93;
const REPEATS_ALLOWED = 1;
const POINTS_PER_REPEAT = 0.3;
const MOST_POINTS = 1.5;

const isRepeat = (one: Ranked, other: Ranked): boolean =>
  one.fileId === other.fileId ||
  (one.vector !== undefined && other.vector !== undefined && dot(one.vector, other.vector) > SAME);

/** Moves repeats down a little, so that one long take or a row of photos does not fill the screen. */
export const spreadOut = (ranked: readonly Ranked[]): Ranked[] =>
  ranked
    .map((item, index) => {
      const repeats = ranked.slice(0, index).filter((other) => isRepeat(item, other)).length;
      const tooMany = Math.max(repeats - REPEATS_ALLOWED, 0);
      return { ...item, points: item.points - Math.min(tooMany * POINTS_PER_REPEAT, MOST_POINTS) };
    })
    .toSorted(byPoints);

export const takeBest = (ranked: readonly Ranked[], limit: number): Ranked[] =>
  ranked.toSorted(byPoints).slice(0, limit);
