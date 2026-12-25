import type { findMomentAt } from "@packages/db/reels/query";

/** Null before it was measured, and for a photo, which has no seconds. */
export const bestRangeOf = (moment: ReturnType<typeof findMomentAt>) => {
  const { bestEnd = null, bestStart = null } = moment ?? {};
  return bestStart === null || bestEnd === null || bestStart === bestEnd
    ? null
    : { end: bestEnd, start: bestStart };
};
