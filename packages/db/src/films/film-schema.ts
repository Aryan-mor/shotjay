import { z } from "zod";
import { GENRES } from "@packages/film/recipes/recipes";

export const filmIdSchema = z.uuid().brand<"FilmId">();
export type FilmId = z.infer<typeof filmIdSchema>;

export const genreSchema = z.enum(GENRES);

/** `working` is only true while the app runs, so a film that was stopped gets another state. */
export const filmStateSchema = z.enum(["new", "working", "ready", "failed"]);
export type FilmState = z.infer<typeof filmStateSchema>;

export const PLAN_AUTHORS = ["agent", "app", "service", "user"] as const;
export const planAuthorSchema = z.enum(PLAN_AUTHORS);
export type PlanAuthor = z.infer<typeof planAuthorSchema>;
