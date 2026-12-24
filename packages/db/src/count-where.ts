import { sql, type SQL } from "drizzle-orm";

/** Counts the rows of a group that fit a condition. */
export const countWhere = (condition: SQL | undefined) =>
  sql<number>`count(case when ${condition} then 1 end)`.mapWith(Number);
