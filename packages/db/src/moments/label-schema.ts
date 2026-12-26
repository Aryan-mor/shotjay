import { z } from "zod";
import { LABEL_GROUPS, LABEL_SOURCES, LABELS, NO_LABEL } from "./labels";

export const labelGroupSchema = z.enum(LABEL_GROUPS);
export const labelSourceSchema = z.enum(LABEL_SOURCES);
export const labelValueSchema = z.enum([
  ...LABELS.mood,
  ...LABELS.place,
  ...LABELS.shot,
  ...LABELS.time,
  NO_LABEL,
]);
/** With `none`, which says that no label of the group fits. */
export type SaidLabel = z.infer<typeof labelValueSchema>;

/** At most one value for each group. */
export const labelsSchema = z.object({
  mood: z.enum(LABELS.mood).optional(),
  place: z.enum(LABELS.place).optional(),
  shot: z.enum(LABELS.shot).optional(),
  time: z.enum(LABELS.time).optional(),
});
export type Labels = z.infer<typeof labelsSchema>;
