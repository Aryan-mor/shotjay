import type { Labels } from "@packages/db/moments/label-schema";
import type { LABELS } from "@packages/db/moments/labels";
import { add, dot, mean } from "@packages/vision/vectors/vectors";
import type { Sentences } from "./sentences";

const PHRASES = {
  day: ["a photo taken in daylight", "a bright day", "sunlight"],
  indoor: ["a photo taken indoors", "inside a room", "the interior of a building"],
  night: ["a photo taken at night", "a dark night scene", "night lights in the dark"],
  outdoor: ["a photo taken outdoors", "outside in nature", "an outdoor scene under the open sky"],
} as const;

/** How much better one side has to fit. Between the two, a moment gets no label. */
const SURE = 0.011;

const choose = <Pair extends (typeof LABELS)[keyof typeof LABELS]>(
  [first, second]: Pair,
  difference: number,
): Pair[number] | undefined => {
  if (Math.abs(difference) < SURE) {
    return undefined;
  }
  return difference > 0 ? first : second;
};

/** Says where and when a moment was filmed, as far as its pictures show it. */
export const createLabeler = ({ meanOf }: Sentences) => {
  const between = async (first: keyof typeof PHRASES, second: keyof typeof PHRASES) => {
    const [one, other] = await Promise.all([meanOf(PHRASES[first]), meanOf(PHRASES[second])]);
    return add(one, other, -1);
  };

  return async (): Promise<(pictures: readonly Float32Array[]) => Labels> => {
    const [place, time] = await Promise.all([
      between("indoor", "outdoor"),
      between("day", "night"),
    ]);
    return (pictures) => {
      const moment = mean(pictures);
      return {
        place: choose(["indoor", "outdoor"], dot(moment, place)),
        time: choose(["day", "night"], dot(moment, time)),
      };
    };
  };
};
