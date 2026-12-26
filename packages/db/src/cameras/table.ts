import { integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { sourceId, sources } from "../sources/table";

/** How far off the clock of a camera was, for the files of one added folder. */
export const cameraClocks = sqliteTable(
  "camera_clocks",
  {
    /** Empty for the files that name no camera. */
    camera: text("camera").notNull(),
    /** Milliseconds to add to what the camera wrote. */
    difference: integer("difference_ms").notNull(),
    sourceId: sourceId("source_id")
      .notNull()
      .references(() => sources.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.sourceId, table.camera] })],
);
