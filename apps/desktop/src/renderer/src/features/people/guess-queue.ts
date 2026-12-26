import type { CommandOutput } from "@packages/core/commands";

export type Guess = CommandOutput<"people.suggestions">[number];

export const guessKey = ({ into, one }: Guess): string => `${one} ${into}`;

/**
 * Sorts the questions by where each was first seen, new ones at the end. So the prepared ones stay
 * next, the shown one is not swapped for another, and one that is taken back returns to its place.
 */
export const keepOrder = (order: readonly string[], guesses: readonly Guess[]): Guess[] => {
  const places = new Map(order.map((key, place) => [key, place]));
  const placeOf = (guess: Guess): number => places.get(guessKey(guess)) ?? order.length;
  return guesses.toSorted((one, other) => placeOf(one) - placeOf(other));
};
