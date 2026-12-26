import type { Camera, Frame, Look, Speed, Transition } from "../vocabulary";

export interface RecipeAct {
  /** The shortest and the longest shot, in beats. */
  beats: readonly [number, number];
  cameras: readonly [Camera, ...Camera[]];
  frames: readonly [Frame, ...Frame[]];
  looks: readonly [Look, ...Look[]];
  name: string;
  /** What happens in it, for the director. */
  note: string;
  /** Its part of the whole film, from 0 to 1. */
  part: number;
  /** What to search for in the footage, in words for a picture. */
  search: readonly [string, ...string[]];
  speeds: readonly [Speed, ...Speed[]];
  /** How the shots begin. The first one is for the first shot of the act. */
  transitions: readonly [Transition, ...Transition[]];
}

/** A genre. It is only data, so a new one needs no new code. */
export interface Recipe {
  acts: readonly [RecipeAct, ...RecipeAct[]];
  bars: boolean;
  /** What the music is like, for the director. */
  music: string;
  rules: readonly string[];
  /** Words to find such music with, when the user has no song. */
  songSearch: string;
  summary: string;
  title: string;
}
