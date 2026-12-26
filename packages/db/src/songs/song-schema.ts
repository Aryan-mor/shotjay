import { z } from "zod";

export const songIdSchema = z.uuid().brand<"SongId">();
export type SongId = z.infer<typeof songIdSchema>;

export const SONG_ORIGINS = ["file", "youtube"] as const;
export const songOriginSchema = z.enum(SONG_ORIGINS);
export type SongOrigin = z.infer<typeof songOriginSchema>;
