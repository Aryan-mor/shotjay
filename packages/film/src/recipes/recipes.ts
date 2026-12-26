import { ACTION } from "./action";
import { COMEDY } from "./comedy";
import type { Recipe } from "./recipe";
import { ROMANCE } from "./romance";
import { SILENT_FILM } from "./silent-film";
import { WEDDING } from "./wedding";

export const GENRES = ["wedding", "romance", "comedy", "action", "silent-film"] as const;
export type Genre = (typeof GENRES)[number];

export const RECIPES: Record<Genre, Recipe> = {
  action: ACTION,
  comedy: COMEDY,
  romance: ROMANCE,
  "silent-film": SILENT_FILM,
  wedding: WEDDING,
};
