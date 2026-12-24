import { describe, expect, it } from "vitest";
import { loudnessOf, SOUND_RATE } from "./loudness";
import { movementBetween, outlineOf } from "./movement";

const WIDTH = 640;
const HEIGHT = 360;

/** Soft spots of light, seen from a camera that points a little to the right and down. */
const view = (right: number, down: number, light = 1): Uint8Array =>
  Uint8Array.from({ length: WIDTH * HEIGHT }, (_, index) => {
    const x = (index % WIDTH) + right;
    const y = Math.floor(index / WIDTH) + down;
    const value = Math.sin(x / 37) * Math.cos(y / 23) + Math.sin((x + y) / 71);
    return Math.round((value + 2) * 40 * light);
  });

const moved = (right: number, down: number, light?: number): number[] => {
  const movement = movementBetween(
    outlineOf(view(0, 0), WIDTH, HEIGHT),
    outlineOf(view(right, down, light), WIDTH, HEIGHT),
  );
  return [movement.right, movement.down].map((share) => Math.round(-share * WIDTH) + 0);
};

describe("movementBetween", () => {
  it("measures how far the camera turned", () => {
    expect(moved(0, 0)).toEqual([0, 0]);
    expect(moved(12, 0)).toEqual([12, 0]);
    const [right = 0, down = 0] = moved(-41, 22);
    expect(Math.abs(right + 41)).toBeLessThanOrEqual(1);
    expect(Math.abs(down - 22)).toBeLessThanOrEqual(1);
  });

  it("does not take a change of light for movement", () => {
    expect(moved(0, 0, 1.2)).toEqual([0, 0]);
  });
});

describe("loudnessOf", () => {
  it("measures one stretch of the sound", () => {
    const sound = Buffer.alloc(SOUND_RATE * 2 * 2);
    for (let index = SOUND_RATE; index < SOUND_RATE * 2; index += 1) {
      sound.writeInt16LE(index % 2 === 0 ? 16_384 : -16_384, index * 2);
    }
    expect(loudnessOf(sound, 0, 1000)).toBe(-90);
    expect(loudnessOf(sound, 1000, 2000)).toBeCloseTo(-6, 0);
    expect(loudnessOf(sound, 5000, 6000)).toBe(-90);
  });
});
