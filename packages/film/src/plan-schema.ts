import { z } from "zod";
import {
  CAMERAS,
  CUES,
  FRAMES,
  LOOKS,
  SPEEDS,
  TEXT_PLACES,
  TEXT_STYLES,
  TRANSITIONS,
  type TextStyle,
} from "./vocabulary";

const MOST_SHOTS = 200;
const LONGEST_WORDS = 80;
const LONGEST_REASON = 300;

const seconds = z.number().nonnegative();

/** A stretch of a candidate, by its short name. `from` counts from the start of the candidate. */
const sourceSchema = z.object({
  from: seconds.default(0),
  moment: z.string(),
  /** The short names of the people the camera follows, such as P1. */
  who: z.array(z.string()).max(3).default([]),
});
export type ShotSource = z.output<typeof sourceSchema>;

export const shotSchema = z.object({
  /** Up to two more pictures next to this one. */
  beside: z.array(sourceSchema).max(2).default([]),
  /** The length while music plays. Half beats are allowed. */
  beats: z.number().positive().multipleOf(0.5).optional(),
  camera: z.enum(CAMERAS).default("push-in"),
  frame: z.enum(FRAMES).default("medium"),
  from: seconds.default(0),
  id: z.string().min(1),
  /** The user wants it to stay as it is. */
  isLocked: z.boolean().default(false),
  /** Shows a stretch that another shot showed already, on purpose. */
  isRepeat: z.boolean().default(false),
  look: z.enum(LOOKS).default("natural"),
  /** Null for a black picture with only text. */
  moment: z.string().nullable(),
  /** The length without music. In an act with music, the music stops for so long. */
  seconds: z.number().positive().max(30).optional(),
  sounds: z
    .array(
      z.object({
        /** Seconds after the start of the shot. */
        at: seconds.default(0),
        cue: z.enum(CUES),
      }),
    )
    .max(4)
    .default([]),
  speed: z.enum(SPEEDS).default("normal"),
  text: z
    .object({
      /** A smaller second line. */
      line: z.string().max(LONGEST_WORDS).optional(),
      /** Only for the styles title and elegant. */
      place: z.enum(TEXT_PLACES).default("center"),
      style: z.enum(TEXT_STYLES),
      words: z.string().min(1).max(LONGEST_WORDS),
    })
    .optional(),
  transition: z.enum(TRANSITIONS).default("cut"),
  who: z.array(z.string()).max(3).default([]),
  why: z.string().max(LONGEST_REASON).default(""),
});
export type Shot = z.output<typeof shotSchema>;

const actSchema = z.object({
  /** Starts a song at a second of it. Without it, the music goes on. Null is silence. */
  music: z
    .object({
      from: seconds,
      /** `fade` lets the song before go out while this one comes in. */
      join: z.enum(["cut", "fade"]).default("cut"),
      song: z.string(),
    })
    .nullable()
    .optional(),
  name: z.string().min(1),
  shots: z.array(shotSchema).min(1),
});
export type Act = z.output<typeof actSchema>;

/** Everything about a video, as one document that a model, the user and the renderer share. */
export const planSchema = z
  .object({
    acts: z.array(actSchema).min(1),
    /** Black bars above and below, as in the cinema. */
    bars: z.boolean().default(false),
    story: z.string().max(1000).default(""),
    title: z.string().min(1).max(LONGEST_WORDS),
    version: z.literal(1).default(1),
  })
  .refine(({ acts }) => acts.flatMap(({ shots }) => shots).length <= MOST_SHOTS, "Too many shots");
export type FilmPlan = z.output<typeof planSchema>;
export type FilmPlanInput = z.input<typeof planSchema>;

/** Text on a black picture or in the picture, but always readable in the time it is there. */
export const LEAST_TEXT_SECONDS: Record<TextStyle, number> = {
  elegant: 1.4,
  intertitle: 1.8,
  meter: 0.4,
  "name-card": 1,
  subtitle: 1.2,
  title: 1.2,
};

export const listShots = (plan: FilmPlan): Shot[] => plan.acts.flatMap(({ shots }) => shots);

/** All stretches that a shot shows. */
export const sourcesOf = ({ beside, from, moment, who }: Shot): ShotSource[] =>
  moment === null ? [] : [{ from, moment, who }, ...beside];
