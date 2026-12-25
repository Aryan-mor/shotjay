import type { Detection, Landmarks, Point } from "./face";

/** YuNet looks for faces on three grids. This is the width of one cell of each. */
export const STRIDES = [8, 16, 32] as const;

/** Less sure finds are not faces often enough. */
const LEAST_SCORE = 0.7;

export interface GridOutput {
  boxes: Float32Array;
  classes: Float32Array;
  objects: Float32Array;
  points: Float32Array;
  stride: number;
}

const share = (value: number | undefined): number => Math.min(Math.max(value ?? 0, 0), 1);

/** The faces of one grid. `inputWidth` is the width of the picture that the detector got. */
export const decodeGrid = (grid: GridOutput, inputWidth: number): Detection[] => {
  const { boxes, classes, objects, points, stride } = grid;
  const columns = inputWidth / stride;
  const faces: Detection[] = [];
  for (let cell = 0; cell < classes.length; cell += 1) {
    const score = Math.sqrt(share(classes[cell]) * share(objects[cell]));
    if (score < LEAST_SCORE) {
      continue;
    }
    const column = cell % columns;
    const row = Math.floor(cell / columns);
    const [dx = 0, dy = 0, dw = 0, dh = 0] = boxes.subarray(cell * 4, cell * 4 + 4);
    const width = Math.exp(dw) * stride;
    const height = Math.exp(dh) * stride;
    const landmark = (index: number): Point => [
      ((points[cell * 10 + 2 * index] ?? 0) + column) * stride,
      ((points[cell * 10 + 2 * index + 1] ?? 0) + row) * stride,
    ];
    const landmarks: Landmarks = [landmark(0), landmark(1), landmark(2), landmark(3), landmark(4)];
    const x = (column + dx) * stride - width / 2;
    const y = (row + dy) * stride - height / 2;
    faces.push({ box: { height, width, x, y }, landmarks, score });
  }
  return faces;
};
