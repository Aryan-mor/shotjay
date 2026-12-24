import { z } from "zod";
import { LABEL_GROUPS, LABELS } from "./labels";

export const labelGroupSchema = z.enum(LABEL_GROUPS);
export const labelValueSchema = z.enum([...LABELS.place, ...LABELS.time]);

/** At most one value for each group. */
export const labelsSchema = z.object({
  place: z.enum(LABELS.place).optional(),
  time: z.enum(LABELS.time).optional(),
});
export type Labels = z.infer<typeof labelsSchema>;
