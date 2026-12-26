import { integer, primaryKey, real, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { Candidate } from "@packages/film/candidate";
import type { FilmPlan } from "@packages/film/plan-schema";
import { checkedInteger, checkedText } from "../checked-column";
import type { PersonId } from "../faces/face-schema";
import { millisecondsSchema } from "../files/file-schema";
import { fileId, files } from "../files/table";
import type { SongId } from "../songs/song-schema";
import { filmIdSchema, filmStateSchema, genreSchema, planAuthorSchema } from "./film-schema";

const filmId = checkedText(filmIdSchema);
const milliseconds = checkedInteger(millisecondsSchema);

/** What the user wants a film to be, and how far it is. */
export const films = sqliteTable("films", {
  /** The stretches a plan can use, by short name. */
  candidates: text("candidates", { mode: "json" }).$type<Candidate[]>().notNull(),
  /** What the models of services cost so far, in dollars. */
  cost: real("cost").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  /** The version of the plan that the draft shows. */
  draft: integer("draft"),
  /** Finished files, the newest last. */
  exports: text("exports", { mode: "json" }).$type<string[]>().notNull(),
  /** Only from these folders, with all folders inside them. Empty for all. */
  folders: text("folders", { mode: "json" }).$type<string[]>().notNull(),
  genre: checkedText(genreSchema)("genre").notNull(),
  id: filmId("id").primaryKey(),
  name: text("name").notNull(),
  /** What somebody should know about the last draft, such as a face that was not found. */
  notes: text("notes", { mode: "json" }).$type<string[]>().notNull(),
  /** In the order of their short names: the first one is P1. */
  people: text("people", { mode: "json" }).$type<PersonId[]>().notNull(),
  problem: text("problem").notNull().default(""),
  /** From 0 to 1, for the step it is in. */
  progress: real("progress").notNull().default(0),
  seconds: integer("seconds").notNull(),
  /** In the order of their short names: the first one is S1. */
  songs: text("songs", { mode: "json" }).$type<SongId[]>().notNull(),
  state: checkedText(filmStateSchema)("state").notNull(),
  /** What it does now, in words. */
  step: text("step").notNull().default(""),
  /** Songs that are missing are looked up on YouTube. */
  usesYouTube: integer("uses_youtube", { mode: "boolean" }).notNull(),
  wish: text("wish").notNull(),
});

/** What the short names of a plan stand for. */
export type PlanCast = Pick<Film, "candidates" | "people" | "songs">;

/** Every version of a plan, so that nothing is lost by a change. */
export const filmPlans = sqliteTable(
  "film_plans",
  {
    author: checkedText(planAuthorSchema)("author").notNull(),
    /** As it was then, because the user can choose other people and songs later. */
    cast: text("cast", { mode: "json" })
      .$type<PlanCast>()
      .notNull()
      .default({ candidates: [], people: [], songs: [] }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    filmId: filmId("film_id")
      .notNull()
      .references(() => films.id, { onDelete: "cascade" }),
    plan: text("plan", { mode: "json" }).$type<FilmPlan>().notNull(),
    version: integer("version").notNull(),
  },
  (table) => [primaryKey({ columns: [table.filmId, table.version] })],
);

/** What a model saw in a stretch of a file, so that nobody pays for it twice. */
export const fileLooks = sqliteTable(
  "file_looks",
  {
    end: milliseconds("end_ms").notNull(),
    fileId: fileId("file_id")
      .notNull()
      .references(() => files.id, { onDelete: "cascade" }),
    model: text("model").notNull(),
    /** Whom it was about, because the pictures are cut around them. */
    people: text("people").notNull(),
    start: milliseconds("start_ms").notNull(),
    words: text("words").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.fileId, table.start, table.end, table.model, table.people] }),
  ],
);

export type Film = typeof films.$inferSelect;
export type FilmPlanRow = typeof filmPlans.$inferSelect;
export type FileLook = typeof fileLooks.$inferSelect;
