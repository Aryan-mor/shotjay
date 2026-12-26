import { describe, expect, it } from "vitest";
import { toCameraPath } from "./camera-path";
import { toFaceTrack, type FaceSample, type SeenFace } from "./face-track";

const face = (x: number, likeness: SeenFace["likeness"]): SeenFace => ({
  height: 0.1,
  likeness,
  x,
  y: 0.4,
});

const samplesOf = (faces: SeenFace[][]): FaceSample[] =>
  faces.map((one, index) => ({ at: index / 2, faces: one }));

describe("toFaceTrack", () => {
  it("follows the right one of two people who look alike", () => {
    const pair = [face(0.3, { P1: 0.7, P2: 0.5 }), face(0.6, { P1: 0.5, P2: 0.7 })];
    const { points, sure } = toFaceTrack(samplesOf([pair, pair]), "P1");
    expect(points.map(({ x }) => x)).toEqual([0.3, 0.3]);
    expect(sure).toBe(1);
  });

  it("keeps a face that turns away, but takes no stranger", () => {
    const seen = [face(0.3, { P1: 0.7 })];
    const turned = [face(0.32, { P1: 0.1 })];
    const stranger = [face(0.8, { P1: 0.1 })];
    const track = toFaceTrack(samplesOf([seen, turned, stranger, seen]), "P1");
    expect(track.points.map(({ at }) => at)).toEqual([0, 0.5, 1.5]);
    expect(toFaceTrack(samplesOf([stranger]), "P1")).toEqual({ points: [], sure: 0 });
  });
});

describe("toCameraPath", () => {
  it("has the person in the picture and never leaves the source", () => {
    const times = Array.from({ length: 50 }, (_, frame) => frame / 25);
    for (const x of [0.02, 0.5, 0.98]) {
      const track = toFaceTrack(
        samplesOf(Array.from({ length: 5 }, () => [face(x, { P1: 0.7 })])),
        "P1",
      );
      const path = toCameraPath({
        beat: 0.5,
        camera: "shake",
        frame: "close",
        length: 2,
        ratio: 16 / 9,
        seed: 1,
        source: { height: 2160, width: 3840 },
        times,
        tracks: [track],
      });
      for (const [index, height] of path.height.entries()) {
        const left = (path.x[index] ?? 0) - height / 2;
        const top = (path.y[index] ?? 0) - height / 2;
        expect(left).toBeGreaterThanOrEqual(-1e-9);
        expect(left + height).toBeLessThanOrEqual(1 + 1e-9);
        expect(top).toBeGreaterThanOrEqual(-1e-9);
        expect(top + height).toBeLessThanOrEqual(1 + 1e-9);
        expect(x).toBeGreaterThanOrEqual(left);
        expect(x).toBeLessThanOrEqual(left + height);
      }
    }
  });
});
