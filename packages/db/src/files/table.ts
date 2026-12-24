import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
  type AnySQLiteColumn,
} from "drizzle-orm/sqlite-core";
import { checkedInteger, checkedText } from "../checked-column";
import { sourceId, sources } from "../sources/table";
import { colorProfileSchema } from "./color-profile-schema";
import {
  fileIdSchema,
  fingerprintSchema,
  frameRateSchema,
  mediaKindSchema,
  millisecondsSchema,
} from "./file-schema";

export const fileId = checkedText(fileIdSchema);
const colorProfile = checkedText(colorProfileSchema);

/** A video or photo. What the index found out about it is empty until it was identified. */
export const files = sqliteTable(
  "files",
  {
    camera: text("camera"),
    capturedAt: integer("captured_at", { mode: "timestamp_ms" }),
    /** Chosen by the user for this clip. It wins over everything else. */
    chosenProfile: colorProfile("chosen_profile"),
    /** The main file, when this one is a copy of it or the small version a camera wrote. */
    copyOf: fileId("copy_of").references((): AnySQLiteColumn => files.id, { onDelete: "set null" }),
    /** Written into the file by the camera. */
    detectedProfile: colorProfile("detected_profile"),
    duration: checkedInteger(millisecondsSchema)("duration_ms"),
    fingerprint: checkedText(fingerprintSchema)("fingerprint"),
    /** The folder inside the source, with `/`. Empty for the source itself. */
    folder: text("folder").notNull(),
    frameRate: checkedText(frameRateSchema)("frame_rate"),
    hasSound: integer("has_sound", { mode: "boolean" }),
    height: integer("height"),
    id: fileId("id").primaryKey(),
    isMissing: integer("is_missing", { mode: "boolean" }).notNull(),
    kind: checkedText(mediaKindSchema)("kind").notNull(),
    modifiedAt: integer("modified_at", { mode: "timestamp_ms" }).notNull(),
    name: text("name").notNull(),
    pixelFormat: text("pixel_format"),
    size: integer("size").notNull(),
    sourceId: sourceId("source_id")
      .notNull()
      .references(() => sources.id, { onDelete: "cascade" }),
    videoCodec: text("video_codec"),
    width: integer("width"),
  },
  (table) => [
    uniqueIndex("files_place").on(table.sourceId, table.folder, table.name),
    index("files_copy_of").on(table.copyOf),
    index("files_fingerprint").on(table.fingerprint),
  ],
);

export type File = typeof files.$inferSelect;
