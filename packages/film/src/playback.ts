import { FILM_RATE, type Speed } from "./vocabulary";

const FAST = 1.35;
const SLOWEST = 0.4;
/** How much of a ramp is over before it gets slow. */
const RAMP_PART = 0.35;

export interface Playback {
  /** The length of a beat, in seconds. */
  beat: number;
  /** The length of the shot, in seconds. */
  length: number;
  speed: Speed;
}

/** Slow motion needs enough pictures: a clip with 25 a second stays at its speed. */
const slowFactor = (sourceRate: number): number =>
  Math.min(Math.max(FILM_RATE / sourceRate, SLOWEST), 1);

/** The second of the source that is seen at a second of the shot. */
export const sourceTime = (
  time: number,
  { beat, length, speed }: Playback,
  sourceRate: number,
): number => {
  const slow = slowFactor(sourceRate);
  switch (speed) {
    case "fast":
      return time * FAST;
    case "freeze":
      return 0;
    case "loop": {
      const half = beat || 0.5;
      return half - Math.abs((time % (2 * half)) - half);
    }
    case "normal":
      return time;
    case "ramp": {
      const turn = length * RAMP_PART;
      return time <= turn ? time : turn + (time - turn) * slow;
    }
    case "slow":
      return time * slow;
  }
};

/** How many seconds of the source a shot needs. */
export const sourceLength = (playback: Playback, sourceRate: number): number =>
  playback.speed === "loop"
    ? Math.min(playback.beat || 0.5, playback.length)
    : sourceTime(playback.length, playback, sourceRate);
