import type { Landmarks, Picture, Point } from "./face";

/** The width and height of the face that SFace reads. */
export const FACE_SIZE = 112;

/** Where SFace expects the five landmarks. From `FaceRecognizerSF` of OpenCV. */
const PLACES: Landmarks = [
  [38.2946, 51.6963],
  [73.5318, 51.5014],
  [56.0252, 71.7366],
  [41.5493, 92.3655],
  [70.7299, 92.2041],
];

const middle = (points: Landmarks): Point => [
  points.reduce((sum, [x]) => sum + x, 0) / points.length,
  points.reduce((sum, [, y]) => sum + y, 0) / points.length,
];

/** The turn, size and move that bring the landmarks closest to their places. */
const fit = (landmarks: Landmarks) => {
  const [fromX, fromY] = middle(landmarks);
  const [toX, toY] = middle(PLACES);
  let along = 0;
  let across = 0;
  let spread = 0;
  for (const [index, [x, y]] of landmarks.entries()) {
    const [placeX, placeY] = PLACES[index] ?? [toX, toY];
    const [dx, dy, u, v] = [x - fromX, y - fromY, placeX - toX, placeY - toY];
    along += dx * u + dy * v;
    across += dx * v - dy * u;
    spread += dx * dx + dy * dy;
  }
  const a = along / spread;
  const b = across / spread;
  return { a, b, x: toX - a * fromX + b * fromY, y: toY - b * fromX - a * fromY };
};

/** Black outside the picture. */
const read = ({ data, height, width }: Picture, x: number, y: number, color: number): number =>
  x < 0 || y < 0 || x >= width || y >= height ? 0 : (data[(y * width + x) * 3 + color] ?? 0);

/** A color between four points of the picture. */
const sample = (picture: Picture, x: number, y: number, color: number): number => {
  const left = Math.floor(x);
  const top = Math.floor(y);
  const dx = x - left;
  const dy = y - top;
  const above =
    read(picture, left, top, color) * (1 - dx) + read(picture, left + 1, top, color) * dx;
  const below =
    read(picture, left, top + 1, color) * (1 - dx) + read(picture, left + 1, top + 1, color) * dx;
  return above * (1 - dy) + below * dy;
};

/** Cuts a face out of a picture, level and in the size that SFace reads. */
export const uprightFace = (picture: Picture, landmarks: Landmarks): Picture => {
  const { a, b, x: moveX, y: moveY } = fit(landmarks);
  const length = a * a + b * b;
  const data = new Uint8Array(FACE_SIZE * FACE_SIZE * 3);
  for (let v = 0; v < FACE_SIZE; v += 1) {
    for (let u = 0; u < FACE_SIZE; u += 1) {
      const x = (a * (u - moveX) + b * (v - moveY)) / length;
      const y = (a * (v - moveY) - b * (u - moveX)) / length;
      for (let color = 0; color < 3; color += 1) {
        data[(v * FACE_SIZE + u) * 3 + color] = Math.round(sample(picture, x, y, color));
      }
    }
  }
  return { data, height: FACE_SIZE, width: FACE_SIZE };
};
