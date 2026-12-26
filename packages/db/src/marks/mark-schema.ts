import { z } from "zod";
import { labelValueSchema } from "../moments/label-schema";
import { LABEL_GROUPS } from "../moments/labels";
import { FLAG_ON, FLAGS, UNSET } from "./mark-values";

export const markGroupSchema = z.enum([...LABEL_GROUPS, ...FLAGS]);
export type MarkGroup = z.infer<typeof markGroupSchema>;

export const markValueSchema = z.enum([...labelValueSchema.options, FLAG_ON, UNSET]);
export type MarkValue = z.infer<typeof markValueSchema>;

export const markSourceSchema = z.enum(["user", "agent"]);
export type MarkSource = z.infer<typeof markSourceSchema>;
