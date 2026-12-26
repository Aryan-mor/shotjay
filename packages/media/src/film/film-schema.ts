import { z } from "zod";
import { colorProfileSchema } from "@packages/db/files/color-profile-schema";
import { mediaKindSchema } from "@packages/db/files/file-schema";
import { LOOKS, SPEEDS, TRANSITIONS } from "@packages/film/vocabulary";

/** How long two shots are seen at the same time. */
export const DISSOLVE_FRAMES = 14;

const share = z.number();
const frameCount = z.number().int().positive();

const panelSchema = z.object({
  file: z.string(),
  height: z.number().int().positive(),
  kind: mediaKindSchema,
  /** The part of the source that is seen in each frame, in shares of the source. */
  path: z.object({ height: z.array(share), x: z.array(share), y: z.array(share) }),
  profile: colorProfileSchema,
  /** In seconds. */
  start: z.number().nonnegative(),
  /** The second of the source that each frame shows, from `start` on. */
  times: z.array(z.number().nonnegative()),
  width: z.number().int().positive(),
});
export type Panel = z.infer<typeof panelSchema>;

export const filmShotSchema = z.object({
  bars: z.boolean(),
  /** A folder of the library for unfinished files. */
  cache: z.string(),
  frames: frameCount,
  height: z.number().int().positive(),
  look: z.enum(LOOKS),
  /** Next to each other. None for a black picture. */
  panels: z.array(panelSchema).max(3),
  speed: z.enum(SPEEDS),
  /** More frames in a file of their own, which the next shot dissolves out of. */
  tail: z.object({ frames: frameCount, target: z.string() }).optional(),
  /** The file to make. */
  target: z.string(),
  transition: z.enum(TRANSITIONS),
  /** The tail of the shot before, for a dissolve. */
  tailBefore: z.string().optional(),
  width: z.number().int().positive(),
});
export type FilmShot = z.infer<typeof filmShotSchema>;

export const joinFilmSchema = z.object({
  /** A folder of the library for unfinished files. */
  cache: z.string(),
  /** Smaller and quicker to load, for a phone or a draft. */
  height: z.number().int().positive(),
  /** The film fades to black at its end for so many seconds. */
  fadeOut: z.number().nonnegative(),
  frames: frameCount,
  quality: z.enum(["draft", "final", "phone"]),
  shots: z.array(z.string()).min(1),
  sound: z.string(),
  target: z.string(),
  /** In the ASS format. */
  text: z.string().optional(),
});
export type JoinFilm = z.infer<typeof joinFilmSchema>;

export const filmSheetSchema = z.object({
  /** The frame in the middle of each shot. */
  frames: z.array(z.number().int().nonnegative()).min(1),
  target: z.string(),
  video: z.string(),
});
export type FilmSheet = z.infer<typeof filmSheetSchema>;

export const stripSchema = z.object({
  /** The part to show, in shares of the source. The whole picture without it. */
  crop: z.object({ height: share, x: share, y: share }).nullable(),
  file: z.string(),
  height: z.number().int().positive(),
  kind: mediaKindSchema,
  pictures: z.number().int().positive(),
  profile: colorProfileSchema,
  seconds: z.number().nonnegative(),
  /** In seconds. */
  start: z.number().nonnegative(),
  tableFolder: z.string(),
  width: z.number().int().positive(),
});
export type Strip = z.infer<typeof stripSchema>;
