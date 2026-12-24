import { z } from "zod";

export const sourceIdSchema = z.uuid().brand<"SourceId">();
export type SourceId = z.infer<typeof sourceIdSchema>;
