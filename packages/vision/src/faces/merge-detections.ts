import type { Box, Detection, Landmarks, Point } from "./face";

/** Two boxes that share more than this are the same face. */
const SAME_FACE_OVERLAP = 0.3;

/** YuNet is trained for faces up to about this size. Above it, the smaller copy is better. */
const LARGEST_GOOD_FACE = 300;

export const overlap = (one: Box, other: Box): number => {
  const width = Math.min(one.x + one.width, other.x + other.width) - Math.max(one.x, other.x);
  const height = Math.min(one.y + one.height, other.y + other.height) - Math.max(one.y, other.y);
  const shared = Math.max(0, width) * Math.max(0, height);
  return shared / (one.width * one.height + other.width * other.height - shared);
};

/** From the points of a smaller copy back to those of the picture. */
export const enlarge = (face: Detection, factor: number): Detection => {
  const point = ([x, y]: Point): Point => [x * factor, y * factor];
  const [first, second, third, fourth, fifth] = face.landmarks;
  const landmarks: Landmarks = [
    point(first),
    point(second),
    point(third),
    point(fourth),
    point(fifth),
  ];
  const { height, width, x, y } = face.box;
  return {
    box: { height: height * factor, width: width * factor, x: x * factor, y: y * factor },
    landmarks,
    score: face.score,
  };
};

const bySureness = (faces: readonly Detection[]): Detection[] =>
  faces.toSorted((one, other) => other.score - one.score);

const isLarge = ({ box }: Detection): boolean =>
  Math.min(box.width, box.height) > LARGEST_GOOD_FACE;

/** Joins the finds in the picture and in its smaller copy, so that each face is there once. */
export const mergeDetections = (
  full: readonly Detection[],
  small: readonly Detection[],
): Detection[] => {
  const ordered = [
    ...bySureness(small.filter(isLarge)),
    ...bySureness(full),
    ...bySureness(small.filter((face) => !isLarge(face))),
  ];
  const kept: Detection[] = [];
  for (const face of ordered) {
    if (!kept.some(({ box }) => overlap(box, face.box) > SAME_FACE_OVERLAP)) {
      kept.push(face);
    }
  }
  return kept;
};
