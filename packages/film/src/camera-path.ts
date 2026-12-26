import { between, type FaceTrack, type TrackPoint } from "./face-track";
import type { Camera, Frame } from "./vocabulary";

/** The part of the source that is seen in each frame of a shot. All in shares of the source. */
export interface CameraPath {
  height: number[];
  /** The middle of the part. */
  x: number[];
  y: number[];
}

/** The height of the picture, counted in heights of the face. */
const FACES_HIGH: Record<Exclude<Frame, "full">, number> = {
  close: 3.6,
  face: 2.4,
  medium: 5.2,
  wide: 9,
};

/** Fewer lines of the source than this look soft in a full HD film. */
const FEWEST_LINES = 480;
/** A little is always cut off, so that the camera has room to move. */
const MOST_HEIGHT = 0.98;
/** Where the face is, from the top of the picture. */
const FACE_PLACE = 0.4;
/** Two people need room next to their faces, too. */
const ROOM_AROUND = 1.9;

const SMOOTH_STEP = 0.1;
const SMOOTH_WIDTH = 0.35;

interface PathInput {
  beat: number;
  camera: Camera;
  frame: Frame;
  /** The width of the picture divided by its height. */
  ratio: number;
  /** Changes the movements that look like chance. */
  seed: number;
  source: { height: number; width: number };
  /** The second of the source that each frame shows. */
  times: readonly number[];
  /** One for each person the camera follows. */
  tracks: readonly FaceTrack[];
  /** The length of the shot, in seconds. */
  length: number;
}

const clamp = (value: number, least: number, most: number): number =>
  least > most ? (least + most) / 2 : Math.min(Math.max(value, least), most);

/** The track at even steps, without its trembling. */
const smooth = (points: readonly TrackPoint[], field: "x" | "y", end: number): number[] => {
  const steps = Math.ceil(end / SMOOTH_STEP) + 1;
  const reach = Math.ceil((SMOOTH_WIDTH * 3) / SMOOTH_STEP);
  const raw = Array.from({ length: steps }, (_, step) =>
    between(points, step * SMOOTH_STEP, field),
  );
  return raw.map((_, step) => {
    let sum = 0;
    let weights = 0;
    for (let offset = -reach; offset <= reach; offset += 1) {
      const weight = Math.exp(-0.5 * ((offset * SMOOTH_STEP) / SMOOTH_WIDTH) ** 2);
      sum += weight * (raw[clamp(step + offset, 0, steps - 1)] ?? 0);
      weights += weight;
    }
    return sum / weights;
  });
};

const atTime = (values: readonly number[], time: number): number => {
  const position = clamp(time / SMOOTH_STEP, 0, values.length - 1);
  const index = Math.floor(position);
  const value = values[index] ?? 0;
  return value + ((values[index + 1] ?? value) - value) * (position - index);
};

const PUSH_A_SECOND = 0.03;
const LONG_PUSH = 0.7;
const DRIFT_ZOOM = 1.08;
const DRIFT = 0.035;

const zoomAt = (part: number, time: number, { beat, camera, length }: PathInput): number => {
  const push = clamp(length * PUSH_A_SECOND, 0.04, 0.16);
  switch (camera) {
    case "drift":
      return DRIFT_ZOOM;
    case "long-push":
      return 1 + LONG_PUSH * part;
    case "pull-out":
      return 1 + push * (1 - part);
    case "pulse":
      return 1.02 + 0.07 * Math.exp(-(time % (beat || 0.5)) / 0.11);
    case "push-in":
      return 1 + push * part;
    case "shake":
      return 1.04;
    case "still":
      return 1;
  }
};

/** Numbers between -1 and 1 that are the same in every run. */
const noise = (seed: number, index: number): number => {
  const value = Math.sin(seed * 127.1 + index * 311.7) * 43_758.5453;
  return 2 * (value - Math.floor(value)) - 1;
};

const SHAKE = 0.008;

const moveAt = (index: number, part: number, { camera, seed }: PathInput): [number, number] => {
  if (camera === "drift") {
    return [DRIFT * (2 * part - 1) * (seed % 2 === 0 ? 1 : -1), 0];
  }
  return camera === "shake" ? [SHAKE * noise(seed, index), SHAKE * noise(seed + 1, index)] : [0, 0];
};

const span = (values: readonly number[]): number => Math.max(...values) - Math.min(...values);

const mean = (values: readonly number[]): number =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

/** Follows the people of a shot smoothly, never leaves the source and never cuts a face off. */
export const toCameraPath = (input: PathInput): CameraPath => {
  const { frame, length, ratio, source, times, tracks } = input;
  const shape = source.width / source.height;
  const most = Math.min(MOST_HEIGHT, (MOST_HEIGHT * shape) / ratio);
  const found = tracks.filter(({ points }) => points.length > 0).map(({ points }) => points);
  const end = Math.max(...times, 0);
  const xs = found.map((points) => smooth(points, "x", end));
  const ys = found.map((points) => smooth(points, "y", end));
  const face = Math.max(0, ...found.map((points) => mean(points.map(({ height }) => height))));

  const heightOfGroup = (): number => {
    const across = Math.max(...times.map((time) => span(xs.map((x) => atTime(x, time)))));
    const down = Math.max(...times.map((time) => span(ys.map((y) => atTime(y, time)))));
    const faceWidth = face / shape;
    return Math.max(
      ((across + ROOM_AROUND * faceWidth) * shape) / ratio,
      down + ROOM_AROUND * face,
    );
  };

  const baseHeight = (): number => {
    if (frame === "full" || found.length === 0) {
      return most;
    }
    const wanted = Math.max(FACES_HIGH[frame] * face, FEWEST_LINES / source.height);
    return Math.min(found.length > 1 ? Math.max(wanted, heightOfGroup()) : wanted, most);
  };

  const base = baseHeight();
  const path: CameraPath = { height: [], x: [], y: [] };
  for (const [index, time] of times.entries()) {
    const part = times.length > 1 ? index / (times.length - 1) : 0;
    const height = base / zoomAt(part, part * length, input);
    const width = (height * ratio) / shape;
    const [moveX, moveY] = moveAt(index, part, input);
    const x = found.length > 0 ? mean(xs.map((values) => atTime(values, time))) : 0.5;
    const y =
      found.length > 0
        ? mean(ys.map((values) => atTime(values, time))) + height * (0.5 - FACE_PLACE)
        : 0.5;
    path.height.push(height);
    path.x.push(clamp(x + moveX * width, width / 2, 1 - width / 2));
    path.y.push(clamp(y + moveY * height, height / 2, 1 - height / 2));
  }
  return path;
};
