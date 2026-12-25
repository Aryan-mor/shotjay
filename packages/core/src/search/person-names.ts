import type { PersonId } from "@packages/db/faces/face-schema";
import { uniformWords } from "./uniform-text";

export interface Named {
  id: PersonId;
  name: string;
}

/** Finds names of people in a typed text, and returns the text without them. */
export const takeNames = (text: string, people: readonly Named[]) => {
  const words = text.split(/\s+/).filter(Boolean);
  const free = words.map(() => true);
  const found: Named[] = [];
  // Longer names first, so that "Ali Reza" is not taken for "Ali".
  for (const person of people.toSorted((one, other) => other.name.length - one.name.length)) {
    const wanted = uniformWords(person.name);
    const length = person.name.split(/\s+/).length;
    const start = words.findIndex((_, index) => {
      const span = free.slice(index, index + length);
      return (
        span.length === length &&
        span.every(Boolean) &&
        uniformWords(words.slice(index, index + length).join(" ")) === wanted
      );
    });
    if (wanted !== "" && start !== -1) {
      free.fill(false, start, start + length);
      found.push(person);
    }
  }
  return { people: found, rest: words.filter((_, index) => free[index]).join(" ") };
};
