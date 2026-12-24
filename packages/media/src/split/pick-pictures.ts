import type { Milliseconds } from "@packages/db/files/file-schema";
import type { Stretch } from "./split-into-moments";

/** Where in a moment its thumbnails are taken, as a share of its length. */
const PLACES = [1 / 6, 1 / 2, 5 / 6];

const nearest = (times: readonly Milliseconds[], wanted: number): Milliseconds | undefined =>
  times.toSorted((one, other) => Math.abs(one - wanted) - Math.abs(other - wanted))[0];

/** Up to three times of key frames, spread over the moment. */
export const pickPictures = (
  { end, start }: Stretch,
  times: readonly Milliseconds[],
): Milliseconds[] => {
  const inside = times.filter((time) => time >= start && time < end);
  const choice = inside.length > 0 ? inside : times;
  const picked = PLACES.map((place) => nearest(choice, start + (end - start) * place));
  return [...new Set(picked.filter((time) => time !== undefined))].toSorted(
    (one, other) => one - other,
  );
};
