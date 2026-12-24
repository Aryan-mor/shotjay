import type { Candidate } from "@packages/db/moments/query";
import { wordsOf } from "./uniform-text";

export type NamePart = "camera" | "folder" | "name";

export interface NameHit {
  /** Whole words, or a number: someone means this name. "dj" is only the beginning of "DJI". */
  isSure: boolean;
  part: NamePart;
}

type Fit = "none" | "start" | "sure";

const DIGIT = /\p{N}/u;

const PARTS: readonly NamePart[] = ["name", "folder", "camera"];
const SHORTEST = 2;

/** Says which name holds all typed words, or their beginnings. */
export const createNameMatch = (typed: readonly string[]) => {
  const isLongEnough = typed.join("").length >= SHORTEST;
  /** Thousands of files share a folder and a camera. */
  const known = new Map<string, Fit>();

  const compare = (words: readonly string[]): Fit => {
    if (!typed.every((start) => words.some((word) => word.startsWith(start)))) {
      return "none";
    }
    return typed.every((start) => DIGIT.test(start) || words.includes(start)) ? "sure" : "start";
  };

  const fitOf = (text: string): Fit => {
    const before = known.get(text);
    if (before !== undefined) {
      return before;
    }
    const fit = compare(wordsOf(text));
    known.set(text, fit);
    return fit;
  };

  return (candidate: Candidate): NameHit | undefined => {
    const part = PARTS.find((name) => fitOf(candidate[name] ?? "") !== "none");
    return isLongEnough && part
      ? { isSure: fitOf(candidate[part] ?? "") === "sure", part }
      : undefined;
  };
};
