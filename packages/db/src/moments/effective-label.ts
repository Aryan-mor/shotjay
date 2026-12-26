import { and, eq, sql } from "drizzle-orm";
import type { SaidLabel } from "./label-schema";
import { LABEL_SOURCES, type LabelGroup } from "./labels";
import { labels, moments } from "./table";

/** The label that counts comes first. Every reader of labels goes by this order. */
export const strongestFirst = sql`case ${labels.source} ${sql.join(
  LABEL_SOURCES.map((source, rank) => sql`when ${source} then ${rank}`),
  sql` `,
)} end`;

/** The label of a moment that counts, for a filter. */
export const effectiveLabel = (group: LabelGroup) =>
  sql<SaidLabel | null>`(select ${labels.value} from ${labels} where ${and(
    eq(labels.momentId, moments.id),
    eq(labels.group, group),
  )} order by ${strongestFirst} limit 1)`;
