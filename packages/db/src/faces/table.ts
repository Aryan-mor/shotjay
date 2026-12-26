import { index, integer, primaryKey, real, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { checkedBytes, checkedInteger, checkedText } from "../checked-column";
import { millisecondsSchema } from "../files/file-schema";
import { fileId, files } from "../files/table";
import { faceIdSchema, faceVectorSchema, personIdSchema } from "./face-schema";

const milliseconds = checkedInteger(millisecondsSchema);
const personId = checkedText(personIdSchema);

/** A group of faces that look like one person. */
export const people = sqliteTable("people", {
  id: personId("id").primaryKey(),
  isHidden: integer("is_hidden", { mode: "boolean" }).notNull().default(false),
  /** Empty until the user gives one. */
  name: text("name").notNull().default(""),
});

export const faces = sqliteTable(
  "faces",
  {
    /** The time of the picture in the video. 0 for a photo. */
    at: milliseconds("at_ms").notNull(),
    fileId: fileId("file_id")
      .notNull()
      .references(() => files.id, { onDelete: "cascade" }),
    height: real("height").notNull(),
    id: checkedText(faceIdSchema)("id").primaryKey(),
    /** The user said who this is, so no later run moves it. */
    isConfirmed: integer("is_confirmed", { mode: "boolean" }).notNull().default(false),
    personId: personId("person_id").references(() => people.id, { onDelete: "set null" }),
    score: real("score").notNull(),
    sharpness: real("sharpness").notNull(),
    side: real("side").notNull(),
    turn: real("turn").notNull(),
    vector: checkedBytes(faceVectorSchema)("vector").notNull(),
    width: real("width").notNull(),
    x: real("x").notNull(),
    y: real("y").notNull(),
  },
  (table) => [
    index("faces_file").on(table.fileId, table.at),
    // Holds what the People page counts, so that the rows with their vectors are not read for it.
    index("faces_person").on(
      table.personId,
      table.fileId,
      table.at,
      table.side,
      table.score,
      table.sharpness,
      table.id,
    ),
  ],
);

/** What the user said about a face, so that it outlives a new run of the step. */
export const faceMarks = sqliteTable(
  "face_marks",
  {
    at: milliseconds("at_ms").notNull(),
    fileId: fileId("file_id")
      .notNull()
      .references(() => files.id, { onDelete: "cascade" }),
    /** True: the face is this person. False: it is not. */
    isPerson: integer("is_person", { mode: "boolean" }).notNull(),
    personId: personId("person_id")
      .notNull()
      .references(() => people.id, { onDelete: "cascade" }),
    /** How the face looked. Null in marks from before this was kept. */
    vector: checkedBytes(faceVectorSchema)("vector"),
    /** The middle of the box, in shares of the picture. */
    x: real("x").notNull(),
    y: real("y").notNull(),
  },
  (table) => [primaryKey({ columns: [table.fileId, table.at, table.x, table.y, table.personId] })],
);
