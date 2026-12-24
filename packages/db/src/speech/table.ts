import { index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { checkedInteger, checkedText } from "../checked-column";
import { millisecondsSchema } from "../files/file-schema";
import { fileId, files } from "../files/table";
import { languageSchema, type Word } from "./speech-schema";

/**
 * What is said in a file, sentence by sentence. `speech_text` holds the same text in a uniform
 * form for the search. A migration made it, because Drizzle cannot describe such a table.
 */
export const speech = sqliteTable(
  "speech",
  {
    end: checkedInteger(millisecondsSchema)("end_ms").notNull(),
    fileId: fileId("file_id")
      .notNull()
      .references(() => files.id, { onDelete: "cascade" }),
    /** Also the row in `speech_text`. */
    id: integer("id").primaryKey({ autoIncrement: true }),
    /** The user wrote or confirmed this text. Otherwise it is a guess. */
    isConfirmed: integer("is_confirmed", { mode: "boolean" }).notNull(),
    language: checkedText(languageSchema)("language").notNull(),
    start: checkedInteger(millisecondsSchema)("start_ms").notNull(),
    text: text("text").notNull(),
    /** Empty for a text of the user, whose words have no times. */
    words: text("words", { mode: "json" }).$type<Word[]>().notNull(),
  },
  (table) => [index("speech_file").on(table.fileId, table.start)],
);

/** What the user said about a stretch of a file, so that it outlives a new run of the step. */
export const speechMarks = sqliteTable(
  "speech_marks",
  {
    end: checkedInteger(millisecondsSchema)("end_ms").notNull(),
    fileId: fileId("file_id")
      .notNull()
      .references(() => files.id, { onDelete: "cascade" }),
    /** False for a new guess that the user asked for, for example in another language. */
    isConfirmed: integer("is_confirmed", { mode: "boolean" }).notNull(),
    language: checkedText(languageSchema)("language").notNull(),
    start: checkedInteger(millisecondsSchema)("start_ms").notNull(),
    text: text("text").notNull(),
  },
  (table) => [primaryKey({ columns: [table.fileId, table.start] })],
);
