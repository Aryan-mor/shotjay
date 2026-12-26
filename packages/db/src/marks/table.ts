import { integer, sqliteTable, uniqueIndex } from "drizzle-orm/sqlite-core";
import { checkedInteger, checkedText } from "../checked-column";
import { millisecondsSchema } from "../files/file-schema";
import { fileId, files } from "../files/table";
import { markGroupSchema, markSourceSchema, markValueSchema } from "./mark-schema";

/**
 * What the user or an agent said about a stretch of a file. It is tied to the file and not to a
 * moment, so that it outlives a new split.
 */
export const userMarks = sqliteTable(
  "user_marks",
  {
    end: checkedInteger(millisecondsSchema)("end_ms").notNull(),
    fileId: fileId("file_id")
      .notNull()
      .references(() => files.id, { onDelete: "cascade" }),
    group: checkedText(markGroupSchema)("mark_group").notNull(),
    /** A newer mark has a higher one, and counts more. */
    id: integer("id").primaryKey({ autoIncrement: true }),
    source: checkedText(markSourceSchema)("source").notNull(),
    start: checkedInteger(millisecondsSchema)("start_ms").notNull(),
    value: checkedText(markValueSchema)("value").notNull(),
  },
  (table) => [
    uniqueIndex("user_marks_place").on(
      table.fileId,
      table.start,
      table.end,
      table.group,
      table.source,
    ),
  ],
);

export type UserMark = typeof userMarks.$inferSelect;
