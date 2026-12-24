import type { Milliseconds } from "@packages/db/files/file-schema";
import { millisecondsSchema } from "@packages/db/files/file-schema";
import { colorDifference, layoutDifference, type PictureContent } from "./picture-content";

export interface KeyFrame {
  at: Milliseconds;
  content: PictureContent;
}

export interface Stretch {
  end: Milliseconds;
  start: Milliseconds;
}

const SHORTEST = 2000;
const LONGEST = 8000;
/** A long take is split between this length and the longest one. */
const EARLIEST_SPLIT = 4000;

/** A cut changes the colors and the layout at once. */
const CUT = { colors: 0.2, layout: 0.3 };
/** The camera now looks at something else than at the start of the moment. */
const NEW_CONTENT = { colors: 0.5, layout: 0.3 };

/** Party lights change the colors all the time. Something new has to change them much more. */
const TIMES_USUAL = 2;
const NEARBY = 6;
const STEADY = 0.03;

interface Edge {
  at: number;
  strength: number;
}

/** How different each key frame is from the one before. */
const changesOf = (frames: readonly KeyFrame[]): number[] =>
  frames.map(({ content }, index) => {
    const before = frames[index - 1];
    return before ? colorDifference(before.content, content) : 0;
  });

const middleOf = (values: readonly number[]): number =>
  values.toSorted((one, other) => one - other)[Math.floor(values.length / 2)] ?? 0;

/** The change that is normal around a key frame. */
const usualChange = (changes: readonly number[], index: number): number =>
  STEADY + middleOf(changes.slice(Math.max(index - NEARBY, 1), index + NEARBY + 1));

/** The largest change after `from`, up to and including `to`. */
const strongestIn = (changes: readonly number[], from: number, to: number): number =>
  changes.reduce(
    (best, change, index) =>
      index > from && index <= to && change > (changes[best] ?? 0) ? index : best,
    to,
  );

/** Where something new begins: at cuts, and where the camera has turned to something else. */
const findEdges = (frames: readonly KeyFrame[]): Edge[] => {
  const changes = changesOf(frames);
  const edges: Edge[] = [];
  let start = 0;

  const isNew = (from: number, to: number, limit: { colors: number; layout: number }): boolean => {
    const [one, other] = [frames[from], frames[to]];
    if (!one || !other) {
      return false;
    }
    const colors = Math.max(limit.colors, TIMES_USUAL * usualChange(changes, to));
    return (
      colorDifference(one.content, other.content) > colors &&
      layoutDifference(one.content, other.content) > limit.layout
    );
  };

  for (const index of frames.keys()) {
    const next = Math.min(index + 1, frames.length - 1);
    if (index > 0 && isNew(index - 1, index, CUT)) {
      edges.push({ at: frames[index]?.at ?? 0, strength: 1 + (changes[index] ?? 0) });
      start = index;
    } else if (isNew(start, index, NEW_CONTENT) && isNew(start, next, NEW_CONTENT)) {
      const edge = strongestIn(changes, start, index);
      edges.push({ at: frames[edge]?.at ?? 0, strength: changes[edge] ?? 0 });
      start = edge;
    }
  }
  return edges;
};

/** Takes out edges until no piece is too short. The weaker edge of a short piece goes first. */
const dropShort = (edges: readonly Edge[], end: number): number[] => {
  const kept: Edge[] = [
    { at: 0, strength: Infinity },
    ...edges.filter(({ at }) => at > 0 && at < end),
    { at: end, strength: Infinity },
  ];
  while (kept.length > 2) {
    const short = kept.findIndex(
      ({ at }, index) => index > 0 && at - (kept[index - 1]?.at ?? 0) < SHORTEST,
    );
    if (short === -1) {
      break;
    }
    const isBeforeWeaker = (kept[short - 1]?.strength ?? 0) < (kept[short]?.strength ?? 0);
    kept.splice(isBeforeWeaker ? short - 1 : short, 1);
  }
  return kept.map(({ at }) => at);
};

/** High where the picture is blurred or moves quickly, so that a split there costs little. */
const weaknessOf = (frames: readonly KeyFrame[], index: number): number => {
  const [before, frame] = [frames[index - 1], frames[index]];
  if (!before || !frame) {
    return 0;
  }
  const movement = layoutDifference(before.content, frame.content);
  return movement / (frame.content.detail + 1);
};

/** Splits a take without a change, so that no moment is too long. */
const splitLong = (start: number, end: number, frames: readonly KeyFrame[]): Stretch[] => {
  const stretches: Stretch[] = [];
  let from = start;
  while (end - from > LONGEST) {
    const earliest = from + EARLIEST_SPLIT;
    const latest = Math.min(from + LONGEST, end - SHORTEST);
    const weakest = frames
      .map(({ at }, index) => ({ at, weakness: weaknessOf(frames, index) }))
      .filter(({ at }) => at >= earliest && at <= latest)
      .toSorted((one, other) => other.weakness - one.weakness)
      .at(0);
    const to = weakest?.at ?? Math.round((earliest + latest) / 2);
    stretches.push(toStretch(from, to));
    from = to;
  }
  return [...stretches, toStretch(from, end)];
};

const toStretch = (start: number, end: number): Stretch => ({
  end: millisecondsSchema.parse(end),
  start: millisecondsSchema.parse(start),
});

/** Splits a whole clip into moments of 2 to 8 seconds, without gaps. */
export const splitIntoMoments = (
  frames: readonly KeyFrame[],
  duration: Milliseconds,
): Stretch[] => {
  const times = dropShort(findEdges(frames), duration);
  return times.slice(1).flatMap((end, index) => splitLong(times[index] ?? 0, end, frames));
};
