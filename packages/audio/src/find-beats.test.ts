import { describe, expect, it } from "vitest";
import { BEAT_SOUND_RATE, findBeats } from "./find-beats";

const FIRST = 0.4;

/** Short hits with a loud bass from `loudFrom` on. */
const makeSong = (
  seconds: number,
  step: number,
  loudFrom = Infinity,
  first = FIRST,
): Float32Array => {
  const sound = new Float32Array(seconds * BEAT_SOUND_RATE);
  for (let time = first; time < seconds - 0.1; time += step) {
    const start = Math.round(time * BEAT_SOUND_RATE);
    for (let index = 0; index < 1500; index += 1) {
      const fade = Math.exp(-index / 300);
      const volume = time >= loudFrom ? 0.9 : 0.1;
      sound[start + index] = volume * fade * Math.sin(index * 0.4);
    }
  }
  return sound;
};

describe("findBeats", () => {
  it.each([0.45, 0.5123, 0.62])("finds a beat every %s seconds", (step) => {
    const { beats, tempo } = findBeats(makeSong(40, step));
    expect(tempo).toBeCloseTo(60 / step, 0);
    for (const beat of beats.slice(4, -4)) {
      const position = (beat - FIRST) / step;
      expect(Math.abs(position - Math.round(position)) * step).toBeLessThan(0.015);
    }
  });

  it("finds where a song gets loud", () => {
    const { rises } = findBeats(makeSong(40, 0.5, 20));
    expect(Math.abs((rises[0] ?? 0) - 20.4)).toBeLessThan(1.1);
  });

  it("has no beat before the song begins", () => {
    const { beats } = findBeats(makeSong(30, 0.5, Infinity, 0));
    expect(beats[0]).toBeGreaterThanOrEqual(0);
  });

  it("gives an even row for a sound without a beat", () => {
    expect(findBeats(new Float32Array(BEAT_SOUND_RATE * 4)).beats.slice(0, 3)).toEqual([0, 0.5, 1]);
  });
});
