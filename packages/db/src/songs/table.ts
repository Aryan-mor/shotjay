import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { checkedInteger, checkedText } from "../checked-column";
import { millisecondsSchema } from "../files/file-schema";
import { songIdSchema, songOriginSchema } from "./song-schema";

/** Music for films. The sound itself is a file of the library with the id as its name. */
export const songs = sqliteTable("songs", {
  /** In seconds, as the film works with them. */
  beats: text("beats", { mode: "json" }).$type<number[]>().notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  duration: checkedInteger(millisecondsSchema)("duration_ms").notNull(),
  /** How loud it is at each beat, from 0 to 9. */
  energy: text("energy", { mode: "json" }).$type<number[]>().notNull(),
  id: checkedText(songIdSchema)("id").primaryKey(),
  /** Where it came from, when it was downloaded. */
  link: text("link"),
  origin: checkedText(songOriginSchema)("origin").notNull(),
  /** Where it gets much louder, the strongest first. In seconds. */
  rises: text("rises", { mode: "json" }).$type<number[]>().notNull(),
  tempo: real("tempo").notNull(),
  title: text("title").notNull(),
});

export type Song = typeof songs.$inferSelect;
