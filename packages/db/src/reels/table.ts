import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { checkedInteger, checkedText } from "../checked-column";
import { millisecondsSchema } from "../files/file-schema";
import { fileId, files } from "../files/table";
import { reelIdSchema, reelItemIdSchema } from "./reel-schema";

const milliseconds = checkedInteger(millisecondsSchema);
const reelId = checkedText(reelIdSchema);

/** An ordered list of stretches of files, made by the user or an agent. */
export const reels = sqliteTable("reels", {
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  id: reelId("id").primaryKey(),
  name: text("name").notNull(),
  note: text("note").notNull().default(""),
});

/** A file and a range, never a moment, so that a new split does not change a reel. */
export const reelItems = sqliteTable(
  "reel_items",
  {
    /** Equal to `start` for a photo. */
    end: milliseconds("end_ms").notNull(),
    fileId: fileId("file_id")
      .notNull()
      .references(() => files.id, { onDelete: "cascade" }),
    id: checkedText(reelItemIdSchema)("id").primaryKey(),
    position: integer("position").notNull(),
    reelId: reelId("reel_id")
      .notNull()
      .references(() => reels.id, { onDelete: "cascade" }),
    start: milliseconds("start_ms").notNull(),
  },
  (table) => [index("reel_items_reel").on(table.reelId, table.position)],
);

export type Reel = typeof reels.$inferSelect;
export type ReelItem = typeof reelItems.$inferSelect;
