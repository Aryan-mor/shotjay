import { describe, expect, it } from "vitest";
import { decodeGrid } from "./decode-detections";
import type { Detection, Landmarks, Picture } from "./face";
import { faceSharpness, faceTurn } from "./face-measures";
import { mergeDetections } from "./merge-detections";
import { shrinkPicture } from "./shrink-picture";
import { uprightFace } from "./upright-face";

const LEVEL: Landmarks = [
  [38.2946, 51.6963],
  [73.5318, 51.5014],
  [56.0252, 71.7366],
  [41.5493, 92.3655],
  [70.7299, 92.2041],
];

/** Every point has its own value, so that a moved point would be seen. */
const pattern = (side: number): Picture => ({
  data: Uint8Array.from({ length: side * side * 3 }, (_, index) => (index * 7) % 251),
  height: side,
  width: side,
});

const detection = (x: number, side: number, score: number): Detection => ({
  box: { height: side, width: side, x, y: 0 },
  landmarks: LEVEL,
  score,
});

describe("finding faces", () => {
  it("leaves a face unchanged that is level already", () => {
    const picture = pattern(112);
    expect(uprightFace(picture, LEVEL).data).toEqual(picture.data);
  });

  it("reads a box from the cell where it was found", () => {
    const classes = new Float32Array(4);
    classes[3] = 1;
    const [face] = decodeGrid(
      {
        boxes: new Float32Array(16),
        classes,
        objects: classes,
        points: new Float32Array(40),
        stride: 32,
      },
      64,
    );
    expect(face?.box).toEqual({ height: 32, width: 32, x: 16, y: 16 });
  });

  it("keeps each face once, and prefers the smaller copy for close-ups", () => {
    const merged = mergeDetections(
      [detection(0, 100, 0.8), detection(1000, 400, 0.9)],
      [detection(2, 100, 0.95), detection(1001, 400, 0.8)],
    );
    expect(merged.map(({ box }) => box.x)).toEqual([1001, 0]);
  });

  it("averages the points it joins", () => {
    const data = Uint8Array.from([0, 0, 0, 100, 100, 100, 0, 0, 0, 100, 100, 100]);
    expect([...shrinkPicture({ data, height: 2, width: 2 }, 2).data]).toEqual([50, 50, 50]);
  });

  it("measures a flat face as not sharp and a turned head as turned", () => {
    expect(faceSharpness({ data: new Uint8Array(75), height: 5, width: 5 })).toBe(0);
    expect(faceTurn(LEVEL)).toBeLessThan(0.05);
    expect(faceTurn([[0, 0], [10, 0], [12, 5], LEVEL[3], LEVEL[4]])).toBeCloseTo(0.7);
  });
});
