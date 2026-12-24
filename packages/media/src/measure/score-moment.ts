import { millisecondsSchema, type Milliseconds } from "@packages/db/files/file-schema";
import type { Scores } from "@packages/db/moments/moment-schema";

/** One look at the clip. */
export interface Look {
  at: Milliseconds;
  detail: number;
  /** How much the light jumped, compared to the looks before and after. */
  flicker: number;
  light: number;
  /** How much the movement of the camera changed. A smooth pan does not shake. */
  shake: number;
}

/** From nothing at `low` to everything at `high`. */
const grade = (value: number, low: number, high: number): number =>
  Math.min(Math.max((value - low) / (high - low), 0), 1);

/** Set with the clips of three kinds of cameras, in daylight and at a party. */
const DETAIL = { high: Math.log(0.2), low: Math.log(0.008) };
const SHAKE = { high: 0.03, low: 0.002 };
const DARK = { high: 0.12, low: 0.01 };
const BRIGHT = { high: 0.97, low: 0.8 };
const FLICKER = { high: 0.12, low: 0.02 };

export const sharpnessOf = (detail: number): number =>
  grade(Math.log(Math.max(detail, 1e-6)), DETAIL.low, DETAIL.high);

/** A dark or shaking picture is still worth something, a completely blurred one is not. */
const LEAST = 0.25;
const atLeast = (value: number): number => LEAST + (1 - LEAST) * value;

export const qualityOf = ({ detail, flicker, light, shake }: Omit<Look, "at">): number => {
  const steady = 1 - grade(shake, SHAKE.low, SHAKE.high);
  const lit = Math.min(
    grade(light, DARK.low, DARK.high),
    1 - grade(light, BRIGHT.low, BRIGHT.high),
  );
  const even = 1 - grade(flicker, FLICKER.low, FLICKER.high);
  return sharpnessOf(detail) * atLeast(steady) * atLeast(lit) * atLeast(even);
};

const mean = (values: readonly number[]): number =>
  values.reduce((sum, value) => sum + value, 0) / Math.max(values.length, 1);

const SHORTEST_RANGE = 2000;
/** The best range grows as long as the seconds next to it are nearly as good. */
const NEARLY_AS_GOOD = 0.85;

interface Range {
  end: number;
  start: number;
}

const inRange = <Item extends { at: number }>(
  items: readonly Item[],
  { end, start }: Range,
): Item[] => items.filter(({ at }) => at >= start && at <= end);

const findBestRange = (moment: Range, looks: readonly (Look & { quality: number })[]): Range => {
  if (moment.end - moment.start <= SHORTEST_RANGE) {
    return moment;
  }
  const qualityIn = (range: Range): number =>
    mean(inRange(looks, range).map(({ quality }) => quality));
  const starts = [
    ...looks.map(({ at }) => at).filter((at) => at + SHORTEST_RANGE <= moment.end),
    moment.end - SHORTEST_RANGE,
  ];
  const ranges = starts.map((start) => ({ end: start + SHORTEST_RANGE, start }));
  let best = ranges[0] ?? moment;
  for (const range of ranges) {
    best = qualityIn(range) > qualityIn(best) ? range : best;
  }
  const enough = qualityIn(best) * NEARLY_AS_GOOD;
  const isPoor = ({ quality }: { quality: number }): boolean => quality < enough;
  const before = looks.filter(({ at }) => at < best.start).findLast(isPoor);
  const after = looks.filter(({ at }) => at > best.end).find(isPoor);
  const lastGood = looks.findLast(({ at }) => after && at < after.at)?.at;
  const firstGood = looks.find(({ at }) => before && at > before.at)?.at;
  return {
    end: Math.max(best.end, after ? (lastGood ?? best.end) : moment.end),
    start: Math.min(best.start, before ? (firstGood ?? best.start) : moment.start),
  };
};

/** Finds the best seconds of a moment. All values but the loudness describe these seconds. */
export const scoreMoment = (
  moment: Range,
  looks: readonly Look[],
  loudness: null | number,
): Scores => {
  const inside = inRange(looks, moment).map((look) => ({ ...look, quality: qualityOf(look) }));
  const range = findBestRange(moment, inside);
  const best = inRange(inside, range);
  const share = (field: "flicker" | "light" | "quality" | "shake"): number =>
    Math.min(mean(best.map((look) => look[field])), 1);
  return {
    bestEnd: millisecondsSchema.parse(range.end),
    bestStart: millisecondsSchema.parse(range.start),
    flicker: share("flicker"),
    light: share("light"),
    loudness,
    quality: share("quality"),
    shake: share("shake"),
    sharpness: mean(best.map(({ detail }) => sharpnessOf(detail))),
  };
};
