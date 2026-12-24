import path from "node:path";

/** Whether `child` is `parent` or somewhere below it. */
export const isInside = (parent: string, child: string): boolean => {
  const way = path.relative(parent, child);
  return !path.isAbsolute(way) && way !== ".." && !way.startsWith(`..${path.sep}`);
};

export const overlaps = (first: string, second: string): boolean =>
  isInside(first, second) || isInside(second, first);
