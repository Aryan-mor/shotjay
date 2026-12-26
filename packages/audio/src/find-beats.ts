import { createSpectrum } from "./spectrum";

/** The sound has to come in at this rate, in mono. */
export const BEAT_SOUND_RATE = 22_050;

const WINDOW = 1024;
const HOP = 256;
const HOPS_A_SECOND = BEAT_SOUND_RATE / HOP;
/** The middle of the window hears a hit, not its start. */
const WINDOW_DELAY = WINDOW / 2 / BEAT_SOUND_RATE;

const BANDS = 32;
const LOWEST = 40;
const HIGHEST = 9000;

const FASTEST = 190;
const SLOWEST = 55;
/** People tap most often at about this speed. */
const USUAL = 115;
const TIGHTNESS = 300;

export interface Song {
  /** In seconds. */
  beats: number[];
  /** How loud it is around each beat, from 0 to 9 for the loudest. */
  energy: number[];
  /** Where it gets much louder, the strongest first. In seconds. */
  rises: number[];
  tempo: number;
}

const bandEdges = (): number[] =>
  Array.from({ length: BANDS + 1 }, (_, band) =>
    Math.round((LOWEST * (HIGHEST / LOWEST) ** (band / BANDS) * WINDOW) / BEAT_SOUND_RATE),
  );

const mean = (values: Float64Array | readonly number[]): number => {
  let sum = 0;
  for (const value of values) {
    sum += value;
  }
  return sum / Math.max(values.length, 1);
};

/** How much louder all bands get from one step to the next. High where something is hit. */
const measureOnsets = (sound: Float32Array) => {
  const spectrum = createSpectrum(WINDOW);
  const edges = bandEdges();
  const steps = Math.max(Math.floor((sound.length - WINDOW) / HOP), 0);
  const onsets = new Float64Array(steps);
  const power = new Float64Array(steps);
  let before = new Float64Array(BANDS);
  for (let step = 0; step < steps; step += 1) {
    const strengths = spectrum(sound, step * HOP);
    const bands = new Float64Array(BANDS);
    let rise = 0;
    for (let band = 0; band < BANDS; band += 1) {
      const from = edges[band] ?? 0;
      const to = Math.max(edges[band + 1] ?? 0, from + 1);
      const level = Math.log1p(10 * mean(strengths.subarray(from, to)));
      bands[band] = level;
      rise += Math.max(level - (before[band] ?? 0), 0);
    }
    onsets[step] = rise;
    power[step] = mean(strengths.map((value) => value * value));
    before = bands;
  }
  return { onsets, power };
};

/** Takes away the slow changes and brings all songs to one size. */
const flatten = (onsets: Float64Array): Float64Array => {
  const reach = Math.round(HOPS_A_SECOND / 2);
  const sums = new Float64Array(onsets.length + 1);
  for (const [index, value] of onsets.entries()) {
    sums[index + 1] = (sums[index] ?? 0) + value;
  }
  const flat = onsets.map((value, index) => {
    const from = Math.max(index - reach, 0);
    const to = Math.min(index + reach, onsets.length);
    return Math.max(value - ((sums[to] ?? 0) - (sums[from] ?? 0)) / (to - from), 0);
  });
  const size = Math.sqrt(mean(flat.map((value) => value * value))) || 1;
  return flat.map((value) => value / size);
};

/** The distance between two beats, in steps. */
const findPeriod = (onsets: Float64Array): number => {
  const shortest = Math.floor((60 / FASTEST) * HOPS_A_SECOND);
  const longest = Math.ceil((60 / SLOWEST) * HOPS_A_SECOND);
  const alike = (lag: number): number => {
    let sum = 0;
    for (let index = lag; index < onsets.length; index += 1) {
      sum += (onsets[index] ?? 0) * (onsets[index - lag] ?? 0);
    }
    return sum / Math.max(onsets.length - lag, 1);
  };
  let best = { period: shortest, score: -Infinity };
  for (let lag = shortest; lag <= longest; lag += 1) {
    const tempo = (60 * HOPS_A_SECOND) / lag;
    const usual = Math.exp(-0.5 * (Math.log2(tempo / USUAL) / 0.9) ** 2);
    const score = (alike(lag) + 0.5 * alike(2 * lag) + 0.25 * alike(4 * lag)) * usual;
    if (score > best.score) {
      best = { period: lag, score };
    }
  }
  return best.period;
};

/** The row of hits that fits best to an even beat (Ellis 2007). */
const trackBeats = (onsets: Float64Array, period: number): number[] => {
  const scores = new Float64Array(onsets.length);
  const previous = new Int32Array(onsets.length).fill(-1);
  for (let index = 0; index < onsets.length; index += 1) {
    let best = 0;
    for (
      let from = Math.max(index - 2 * period, 0);
      from <= index - Math.round(period / 2);
      from += 1
    ) {
      const score = (scores[from] ?? 0) - TIGHTNESS * Math.log((index - from) / period) ** 2;
      if (score > best) {
        best = score;
        previous[index] = from;
      }
    }
    scores[index] = (onsets[index] ?? 0) + best;
  }
  let last = 0;
  for (let index = Math.max(onsets.length - 2 * period, 0); index < onsets.length; index += 1) {
    last = (scores[index] ?? 0) > (scores[last] ?? 0) ? index : last;
  }
  const beats: number[] = [];
  for (let index = last; index >= 0; index = previous[index] ?? -1) {
    beats.push(index);
  }
  return beats.toReversed();
};

/** Half a frame of a film. Nobody sees a cut that is off by less. */
const EVEN_ENOUGH = 0.045;

/** Most songs are made with a machine that keeps time, so an even line is better than each hit. */
const straighten = (beats: readonly number[]): number[] => {
  const middle = (beats.length - 1) / 2;
  const average = mean(beats);
  let across = 0;
  let along = 0;
  for (const [index, beat] of beats.entries()) {
    across += (index - middle) * (beat - average);
    along += (index - middle) ** 2;
  }
  const step = across / (along || 1);
  const line = beats.map((_, index) => average + (index - middle) * step);
  const off = beats.map((beat, index) => Math.abs(beat - (line[index] ?? 0)));
  const far = off.filter((distance) => distance > EVEN_ENOUGH).length;
  return far < beats.length * 0.1 ? line : [...beats];
};

const LEVELS = 9;
/** Everything quieter than this below the loudest part counts as silence. In decibels. */
const QUIET = 30;
const BEATS_BEFORE = 8;
const BEATS_AFTER = 16;
const MOST_RISES = 4;

const measureEnergy = (beats: readonly number[], power: Float64Array): number[] => {
  const levels = beats.map((beat, index) => {
    const from = Math.round(beat * HOPS_A_SECOND);
    const to = Math.round((beats[index + 1] ?? beat + 0.5) * HOPS_A_SECOND);
    return 10 * Math.log10(mean(power.subarray(from, to)) + 1e-9);
  });
  const loudest = Math.max(...levels);
  return levels.map((level) => Math.max((level - loudest + QUIET) / QUIET, 0) * LEVELS);
};

const findRises = (beats: readonly number[], energy: readonly number[]): number[] => {
  const rises = beats
    .map((beat, index) => ({
      beat,
      rise:
        mean(energy.slice(index, index + BEATS_AFTER)) -
        mean(energy.slice(Math.max(index - BEATS_BEFORE, 0), index)),
    }))
    .slice(BEATS_BEFORE, -BEATS_AFTER)
    .toSorted((one, other) => other.rise - one.rise);
  const chosen: number[] = [];
  for (const { beat, rise } of rises) {
    const isNew = chosen.every((other) => Math.abs(other - beat) > 8);
    if (rise > 0.5 && isNew && chosen.length < MOST_RISES) {
      chosen.push(beat);
    }
  }
  return chosen;
};

const LEAST_BEATS = 8;
/** For a sound without a beat, such as a slow pad. */
const EVEN_STEP = 0.5;

/** Where the beats of a song are, and where it is quiet and loud. */
export const findBeats = (sound: Float32Array): Song => {
  const { onsets, power } = measureOnsets(sound);
  const flat = flatten(onsets);
  const steps = flat.length > 0 ? trackBeats(flat, findPeriod(flat)) : [];
  const found = steps.map((step) => step / HOPS_A_SECOND + WINDOW_DELAY);
  const beats =
    found.length >= LEAST_BEATS
      ? straighten(found).filter((beat) => beat >= 0)
      : Array.from(
          { length: Math.max(Math.floor(sound.length / BEAT_SOUND_RATE / EVEN_STEP), 2) },
          (_, index) => index * EVEN_STEP,
        );
  const energy = measureEnergy(beats, power);
  const length = (beats.at(-1) ?? 0) - (beats[0] ?? 0);
  return {
    beats,
    energy: energy.map((level) => Math.round(level)),
    rises: findRises(beats, energy),
    tempo: length > 0 ? (60 * (beats.length - 1)) / length : 0,
  };
};
