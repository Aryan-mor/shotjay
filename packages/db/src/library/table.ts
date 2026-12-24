import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { DEFAULT_LANGUAGES, type Language } from "../speech/languages";

/** What is true for the whole library. It has one row. */
export const library = sqliteTable("library", {
  id: integer("id").primaryKey(),
  isPaused: integer("is_paused", { mode: "boolean" }).notNull(),
  /** The languages that are spoken in the footage. */
  languages: text("languages", { mode: "json" })
    .$type<Language[]>()
    .notNull()
    .default([...DEFAULT_LANGUAGES]),
});
