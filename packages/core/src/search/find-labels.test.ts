import { describe, expect, it } from "vitest";
import { VECTOR_LENGTH } from "@packages/db/moments/vector-schema";
import { createLabeler } from "./find-labels";

const axis = (index: number, value = 1): Float32Array => {
  const vector = new Float32Array(VECTOR_LENGTH);
  vector[index] = value;
  return vector;
};

/** Each of the four sides has a direction of its own. */
const SIDES = ["inside", "outdoor", "bright", "dark"];
const meanOf = (texts: readonly string[]): Promise<Float32Array> =>
  Promise.resolve(axis(SIDES.findIndex((side) => texts.some((text) => text.includes(side)))));

const findLabels = await createLabeler({ encode: () => Promise.reject(new Error()), meanOf })();

describe("labels", () => {
  it("say where and when it was, from all pictures together", () => {
    expect(findLabels([axis(1), axis(3)])).toEqual({ place: "outdoor", time: "night" });
    expect(findLabels([axis(0), axis(0), axis(2)])).toEqual({ place: "indoor", time: "day" });
  });

  it("stay empty when the pictures do not show it", () => {
    expect(findLabels([axis(0, 0.005)])).toEqual({ place: undefined, time: undefined });
  });
});
