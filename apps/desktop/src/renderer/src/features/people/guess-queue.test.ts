import { describe, expect, it } from "vitest";
import { guessKey, keepOrder, type Guess } from "./guess-queue";

const guess = (one: string): Guess => ({ into: "into", one }) as Guess;

describe("keepOrder", () => {
  it("keeps the first seen places and puts new ones at the end", () => {
    const order = ["a", "b", "c"].map((one) => guessKey(guess(one)));
    const next = [guess("d"), guess("c"), guess("a")];

    expect(keepOrder(order, next).map(({ one }) => one)).toEqual(["a", "c", "d"]);
  });
});
