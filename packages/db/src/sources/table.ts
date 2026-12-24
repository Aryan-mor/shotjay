import { integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { checkedText } from "../checked-column";
import { colorProfileSchema } from "../files/color-profile-schema";
import { sourceIdSchema } from "./source-id";

export const sourceId = checkedText(sourceIdSchema);

/** A folder of the user that holds footage. */
export const sources = sqliteTable("sources", {
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  id: sourceId("id").primaryKey(),
  /** The folder could not be reached, for example because its drive is not connected. */
  isOffline: integer("is_offline", { mode: "boolean" }).notNull(),
  /** The user agreed to the time and space that looking through its files takes. */
  isStarted: integer("is_started", { mode: "boolean" }).notNull().default(false),
  path: text("path").notNull().unique(),
  scannedAt: integer("scanned_at", { mode: "timestamp_ms" }),
  /** Files that are neither videos nor photos. */
  skippedFiles: integer("skipped_files").notNull(),
});

/** The color the user chose for the clips of a folder in which the camera left no mark. */
export const folderColors = sqliteTable(
  "folder_colors",
  {
    folder: text("folder").notNull(),
    profile: checkedText(colorProfileSchema)("profile").notNull(),
    sourceId: sourceId("source_id")
      .notNull()
      .references(() => sources.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.sourceId, table.folder] })],
);

export type Source = typeof sources.$inferSelect;
