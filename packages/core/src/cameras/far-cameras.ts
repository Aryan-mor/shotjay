const FAR = 30 * 24 * 60 * 60 * 1000;

interface Dates {
  first: Date | null;
  last: Date | null;
}

/** Whether all dates of one camera lie more than 30 days away from those of every other one. */
export const isFarFromAll = ({ first, last }: Dates, others: readonly Dates[]): boolean => {
  if (!first || !last) {
    return false;
  }
  const gaps = others.flatMap((other) =>
    other.first && other.last
      ? [Math.max(other.first.getTime() - last.getTime(), first.getTime() - other.last.getTime())]
      : [],
  );
  return gaps.length > 0 && gaps.every((gap) => gap > FAR);
};
