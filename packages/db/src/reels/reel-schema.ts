import { z } from "zod";

export const reelIdSchema = z.uuid().brand<"ReelId">();
export type ReelId = z.infer<typeof reelIdSchema>;

export const reelItemIdSchema = z.uuid().brand<"ReelItemId">();
export type ReelItemId = z.infer<typeof reelItemIdSchema>;
