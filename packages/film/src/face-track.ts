/** A face in one picture. Places and sizes are in shares of the picture. */
export interface SeenFace {
  height: number;
  /** How much it looks like each person, by short name. From -1 to 1. */
  likeness: Readonly<Partial<Record<string, number>>>;
  /** The middle of the face. */
  x: number;
  y: number;
}

export interface FaceSample {
  /** In seconds from the start of the stretch. */
  at: number;
  faces: readonly SeenFace[];
}

export interface TrackPoint {
  at: number;
  height: number;
  x: number;
  y: number;
}

export interface FaceTrack {
  points: TrackPoint[];
  /** The part of the pictures in which it surely is this person. */
  sure: number;
}

const ALIKE = 0.4;
/** Another person must fit worse by this much. Two bearded friends are easily taken for each other. */
const MARGIN = 0.04;
/** A place that far from the usual one is another face. */
const FAR_AWAY = 0.3;
const MOST_GROWTH = 1.7;

const median = (values: readonly number[]): number =>
  values.toSorted((one, other) => one - other)[Math.floor(values.length / 2)] ?? 0;

const likenessOf = ({ likeness }: SeenFace, person: string): number => likeness[person] ?? -1;

const likenessToOthers = ({ likeness }: SeenFace, person: string): number =>
  Math.max(
    -1,
    ...Object.entries(likeness).map(([other, value]) => (other === person ? -1 : (value ?? -1))),
  );

const surelyIs = (face: SeenFace, person: string): boolean =>
  likenessOf(face, person) >= ALIKE &&
  likenessOf(face, person) >= likenessToOthers(face, person) + MARGIN;

const surePoint = ({ at, faces }: FaceSample, person: string): TrackPoint[] => {
  const [best] = faces
    .filter((face) => surelyIs(face, person))
    .toSorted((one, other) => likenessOf(other, person) - likenessOf(one, person));
  return best ? [{ at, height: best.height, x: best.x, y: best.y }] : [];
};

const withoutJumps = (points: readonly TrackPoint[]): TrackPoint[] => {
  const x = median(points.map((point) => point.x));
  const y = median(points.map((point) => point.y));
  return points.filter(
    (point) => Math.abs(point.x - x) < FAR_AWAY && Math.abs(point.y - y) < FAR_AWAY,
  );
};

/** The value between two points, and the first or last one outside of them. */
export const between = (
  points: readonly TrackPoint[],
  at: number,
  field: "height" | "x" | "y",
): number => {
  const after = points.findIndex((point) => point.at >= at);
  const next = points[after];
  const before = points[after === -1 ? points.length - 1 : after - 1];
  if (!next || !before) {
    return (next ?? before)?.[field] ?? 0;
  }
  const part = (at - before.at) / (next.at - before.at || 1);
  return before[field] + (next[field] - before[field]) * part;
};

/** A turned face looks like nobody. It is still the same one when it is where the face just was. */
const pointNear = (
  { at, faces }: FaceSample,
  person: string,
  sure: readonly TrackPoint[],
): TrackPoint[] => {
  const height = between(sure, at, "height");
  const x = between(sure, at, "x");
  const y = between(sure, at, "y");
  const near = faces.find(
    (face) =>
      likenessToOthers(face, person) < ALIKE &&
      Math.hypot(face.x - x, face.y - y) < height &&
      face.height < height * MOST_GROWTH &&
      face.height > height / MOST_GROWTH,
  );
  return near ? [{ at, height: near.height, x: near.x, y: near.y }] : [];
};

/** Where one person is during a stretch. Without points when the person was not found. */
export const toFaceTrack = (samples: readonly FaceSample[], person: string): FaceTrack => {
  const sure = withoutJumps(samples.flatMap((sample) => surePoint(sample, person)));
  if (sure.length === 0) {
    return { points: [], sure: 0 };
  }
  const known = new Map(sure.map((point) => [point.at, point]));
  const points = samples.flatMap((sample) => {
    const point = known.get(sample.at);
    return point ? [point] : pointNear(sample, person, sure);
  });
  return { points, sure: sure.length / samples.length };
};
