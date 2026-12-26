/** The only words a film plan can use. The renderer knows each of them, and nothing else. */

/** How much of a person is in the picture. `full` shows the whole picture and follows nobody. */
export const FRAMES = ["face", "close", "medium", "wide", "full"] as const;
export type Frame = (typeof FRAMES)[number];

export const CAMERAS = [
  "still",
  "push-in",
  "long-push",
  "pull-out",
  "drift",
  "pulse",
  "shake",
] as const;
export type Camera = (typeof CAMERAS)[number];

/** `ramp` starts normal and gets slow. `loop` goes back and forth on the beat. */
export const SPEEDS = ["normal", "slow", "ramp", "fast", "loop", "freeze"] as const;
export type Speed = (typeof SPEEDS)[number];

export const LOOKS = [
  "natural",
  "warm",
  "dream",
  "faded",
  "noir",
  "cold",
  "fire",
  "night-vision",
  "old-film",
] as const;
export type Look = (typeof LOOKS)[number];

/** How a shot begins. `iris` opens as a circle, as in silent films. */
export const TRANSITIONS = ["cut", "dissolve", "flash", "leak", "black", "whip", "iris"] as const;
export type Transition = (typeof TRANSITIONS)[number];

export const TEXT_STYLES = [
  "title",
  "elegant",
  "name-card",
  "subtitle",
  "meter",
  "intertitle",
] as const;
export type TextStyle = (typeof TEXT_STYLES)[number];

/** Where large words stand, so that they do not cover a face. */
export const TEXT_PLACES = ["center", "top", "bottom"] as const;
export type TextPlace = (typeof TEXT_PLACES)[number];

export const CUES = [
  "boom",
  "riser",
  "whoosh",
  "scratch",
  "crickets",
  "beep",
  "shutter",
  "heartbeat",
  "ding",
  "projector",
] as const;
export type Cue = (typeof CUES)[number];

/** All shots are drawn at this rate, whatever the cameras wrote. */
export const FILM_RATE = 25;
