/** Samples a second of all sound that is heard here: mono, from -1 to 1. */
export const SAMPLE_RATE = 16_000;

/** Reads the samples from `start` up to `end`, both counted in samples. */
export type ReadSound = (start: number, end: number) => Promise<Float32Array>;

/** A stretch of sound, in seconds. */
export interface Span {
  end: number;
  start: number;
}
