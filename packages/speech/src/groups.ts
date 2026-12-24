import type { Span } from "./sound";

/** Parts with a longer pause between them are judged on their own. */
const LONGEST_PAUSE = 10;
/** Detection hears 30 seconds at most. */
const MOST_SPEECH = 25;
/** So that one recognition never holds much sound. */
const LONGEST_GROUP = 60;
/** Around a stretch, so that no word is cut. */
export const PADDING = 0.3;

export interface Group {
  /** Where someone speaks. */
  parts: Span[];
  /** What is recognized in one go. */
  span: Span;
}

const speechOf = (parts: readonly Span[]): number =>
  parts.reduce((sum, { end, start }) => sum + end - start, 0);

const belongs = (group: readonly Span[], part: Span): boolean => {
  const first = group[0];
  const last = group.at(-1);
  return (
    first !== undefined &&
    last !== undefined &&
    part.start - last.end < LONGEST_PAUSE &&
    speechOf(group) < MOST_SPEECH &&
    part.end - first.start <= LONGEST_GROUP
  );
};

/** Joins parts that lie close together. Longer sound tells the language much better. */
export const groupParts = (parts: readonly Span[]): Group[] => {
  const groups: Span[][] = [];
  for (const part of parts) {
    const current = groups.at(-1);
    if (current && belongs(current, part)) {
      current.push(part);
    } else {
      groups.push([part]);
    }
  }
  return groups.map((group, index) => {
    const start = group[0]?.start ?? 0;
    const end = group.at(-1)?.end ?? start;
    const before = groups[index - 1]?.at(-1)?.end;
    const after = groups[index + 1]?.[0]?.start;
    // Never past the middle to the next group, or a word would be heard twice.
    const least = before === undefined ? 0 : (before + start) / 2;
    const most = after === undefined ? Infinity : (end + after) / 2;
    return {
      parts: group,
      span: { end: Math.min(end + PADDING, most), start: Math.max(start - PADDING, least) },
    };
  });
};
