import { index, integer, primaryKey, real, sqliteTable } from "drizzle-orm/sqlite-core";
import { checkedBytes, checkedInteger, checkedText } from "../checked-column";
import { millisecondsSchema } from "../files/file-schema";
import { fileId, files } from "../files/table";
import { labelGroupSchema, labelSourceSchema, labelValueSchema } from "./label-schema";
import { momentIdSchema, pictureSetSchema } from "./moment-schema";
import { vectorSchema } from "./vector-schema";

const milliseconds = checkedInteger(millisecondsSchema);
const momentId = checkedText(momentIdSchema);

/** A stretch of a video with about the same content, or a whole photo. The index can replace it. */
export const moments = sqliteTable(
  "moments",
  {
    bestEnd: milliseconds("best_end_ms"),
    bestStart: milliseconds("best_start_ms"),
    end: milliseconds("end_ms").notNull(),
    fileId: fileId("file_id")
      .notNull()
      .references(() => files.id, { onDelete: "cascade" }),
    flicker: real("flicker"),
    id: momentId("id").primaryKey(),
    /** This and the next one follow the marks of the user. */
    isFavorite: integer("is_favorite", { mode: "boolean" }).notNull().default(false),
    isHidden: integer("is_hidden", { mode: "boolean" }).notNull().default(false),
    light: real("light"),
    loudness: real("loudness"),
    pictureSet: checkedText(pictureSetSchema)("picture_set").notNull(),
    /** Empty until the detail pass. */
    quality: real("quality"),
    shake: real("shake"),
    sharpness: real("sharpness"),
    start: milliseconds("start_ms").notNull(),
  },
  (table) => [index("moments_file").on(table.fileId, table.start)],
);

/** A thumbnail of a moment. */
export const frames = sqliteTable(
  "frames",
  {
    at: milliseconds("at_ms").notNull(),
    momentId: momentId("moment_id")
      .notNull()
      .references(() => moments.id, { onDelete: "cascade" }),
    /** What it shows, for the search. Empty until that step. */
    vector: checkedBytes(vectorSchema)("vector"),
  },
  (table) => [primaryKey({ columns: [table.momentId, table.at] })],
);

/** What a moment is, in fixed words. Each source has its own row, so that none removes another. */
export const labels = sqliteTable(
  "labels",
  {
    group: checkedText(labelGroupSchema)("label_group").notNull(),
    momentId: momentId("moment_id")
      .notNull()
      .references(() => moments.id, { onDelete: "cascade" }),
    source: checkedText(labelSourceSchema)("source").notNull(),
    value: checkedText(labelValueSchema)("value").notNull(),
  },
  (table) => [primaryKey({ columns: [table.momentId, table.group, table.source] })],
);

export type Moment = typeof moments.$inferSelect;
