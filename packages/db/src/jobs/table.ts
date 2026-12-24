import { index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { checkedInteger, checkedText } from "../checked-column";
import { millisecondsSchema } from "../files/file-schema";
import { fileId, files } from "../files/table";
import { jobStateSchema, jobStepSchema } from "./job-schema";

/** One step of indexing one file. */
export const jobs = sqliteTable(
  "jobs",
  {
    /** How often the indexer stopped while it did this job. */
    crashes: integer("crashes").notNull(),
    error: text("error"),
    fileId: fileId("file_id")
      .notNull()
      .references(() => files.id, { onDelete: "cascade" }),
    state: checkedText(jobStateSchema)("state").notNull(),
    step: checkedText(jobStepSchema)("step").notNull(),
    stepVersion: integer("step_version").notNull(),
    /** How long the step worked on the file. Later estimates follow it. */
    took: checkedInteger(millisecondsSchema)("took_ms"),
  },
  (table) => [
    primaryKey({ columns: [table.fileId, table.step] }),
    index("jobs_next").on(table.state, table.crashes),
  ],
);
