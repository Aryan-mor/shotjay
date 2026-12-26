import type { UserMark } from "./table";

interface Stretch {
  end: number;
  start: number;
}

const overlap = (one: Stretch, other: Stretch): number =>
  Math.min(one.end, other.end) - Math.max(one.start, other.start);

/** A photo has no length, so everything that touches it covers it. */
const isCovered = (moment: Stretch, mark: Stretch): boolean => {
  const length = moment.end - moment.start;
  const shared = overlap(moment, mark);
  return length === 0 ? shared >= 0 : shared > length / 2;
};

/**
 * The moments that a mark is about: all that it covers by more than half, or else the one that it
 * overlaps most. None when that part of the file is gone.
 */
export const momentsOf = <Moment extends Stretch>(
  mark: Stretch,
  moments: readonly Moment[],
): Moment[] => {
  const covered = moments.filter((moment) => isCovered(moment, mark));
  if (covered.length > 0) {
    return covered;
  }
  const [most] = moments
    .filter((moment) => overlap(moment, mark) > 0)
    .toSorted((one, other) => overlap(other, mark) - overlap(one, mark));
  return most ? [most] : [];
};

/** For each source and group, the newest mark that is about each moment. */
export const newestMarks = <Moment extends Stretch & { id: string }>(
  marks: readonly UserMark[],
  moments: readonly Moment[],
): { mark: UserMark; moment: Moment }[] => {
  const newest = new Map<string, { mark: UserMark; moment: Moment }>();
  for (const mark of marks.toSorted((one, other) => one.id - other.id)) {
    for (const moment of momentsOf(mark, moments)) {
      newest.set([moment.id, mark.source, mark.group].join(" "), { mark, moment });
    }
  }
  return [...newest.values()];
};
