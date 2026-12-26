import { rateParts } from "@packages/media/render/frame-rate";

/** Above this, a rate is divided. It leaves room for 29.97 and 30. */
const HIGHEST_RATE = 31;
/** For a reel of photos, or of videos that do not say their rate. */
const DEFAULT_RATE = "25/1";

/** Divided by a whole number, so that slow motion footage loses frames evenly: 100 gives 25. */
const lowered = (frameRate: string): null | string => {
  const { frames, per } = rateParts(frameRate);
  // Some files say "0/0".
  if (!frames || !per) {
    return null;
  }
  return `${frames}/${per * Math.ceil(frames / per / HIGHEST_RATE)}`;
};

/** The frame rate of a rendered reel: the one that most of its video time has. */
export const outputRate = (
  items: readonly { end: number; frameRate: null | string; start: number }[],
): string => {
  const lengths = new Map<string, number>();
  for (const { end, frameRate, start } of items) {
    const rate = frameRate && lowered(frameRate);
    if (rate) {
      lengths.set(rate, (lengths.get(rate) ?? 0) + end - start);
    }
  }
  const [longest] = [...lengths].toSorted(([, one], [, other]) => other - one);
  return longest?.[0] ?? DEFAULT_RATE;
};
