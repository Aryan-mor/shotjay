import { nearestBeat, timeOfBeat, type BeatGrid } from "./beat-grid";
import type { FilmPlan, Shot } from "./plan-schema";
import { FILM_RATE, type Cue } from "./vocabulary";

export interface FilmSong {
  beats: BeatGrid;
  /** In seconds. */
  duration: number;
}

export interface TimedShot {
  act: number;
  /** The first frame, and the first one that is not part of the shot any more. */
  end: number;
  /** The length of one beat here, in seconds. Zero without music. */
  beat: number;
  shot: Shot;
  start: number;
}

/** A stretch of a song. All times are in seconds. */
export interface MusicPart {
  /** Where it is in the film. */
  at: number;
  /** How it goes out: at once, like a tape that is stopped, or slowly. */
  end: "cut" | "fade" | "tape-stop";
  /** Where it starts in the song. */
  from: number;
  join: "cut" | "fade";
  seconds: number;
  song: string;
}

export interface TimedCue {
  at: number;
  cue: Cue;
}

export interface Timeline {
  cues: TimedCue[];
  frames: number;
  music: MusicPart[];
  shots: TimedShot[];
}

interface Playing {
  /** Of the song, in beats. */
  beat: number;
  grid: BeatGrid;
  join: "cut" | "fade";
  song: string;
  /** Where this stretch began, in the film and in the song. */
  since: { at: number; beat: number };
}

const DEFAULT_SECONDS = 2;

/**
 * Puts the shots and the music on one line. The exact time goes on in fractions and only the cuts
 * are rounded to frames, so that a long film does not drift away from its beat.
 */
export const toTimeline = (
  plan: FilmPlan,
  songs: Readonly<Partial<Record<string, FilmSong>>>,
): Timeline => {
  const timeline: Timeline = { cues: [], frames: 0, music: [], shots: [] };
  let now = 0;
  let playing: Playing | undefined;

  const stopMusic = (end: MusicPart["end"]): void => {
    if (playing && playing.beat > playing.since.beat) {
      const from = timeOfBeat(playing.grid, playing.since.beat);
      timeline.music.push({
        at: playing.since.at,
        end,
        from,
        join: playing.join,
        seconds: timeOfBeat(playing.grid, playing.beat) - from,
        song: playing.song,
      });
    }
  };

  const lengthOf = ({ beats, seconds }: Shot): number => {
    if (!playing || seconds !== undefined || beats === undefined) {
      return seconds ?? DEFAULT_SECONDS;
    }
    const { beat, grid } = playing;
    return timeOfBeat(grid, beat + beats) - timeOfBeat(grid, beat);
  };

  for (const [act, { music, shots }] of plan.acts.entries()) {
    if (music !== undefined) {
      stopMusic(music?.join === "fade" ? "fade" : "cut");
      const song = music ? songs[music.song] : undefined;
      const beat = music && song ? nearestBeat(song.beats, music.from) : 0;
      playing =
        music && song
          ? {
              beat,
              grid: song.beats,
              join: music.join,
              since: { at: now, beat },
              song: music.song,
            }
          : undefined;
    }
    for (const shot of shots) {
      const length = lengthOf(shot);
      const start = Math.round(now * FILM_RATE);
      const isPause = playing !== undefined && shot.seconds !== undefined;
      if (isPause) {
        stopMusic("tape-stop");
      }
      timeline.shots.push({
        act,
        beat: playing
          ? timeOfBeat(playing.grid, playing.beat + 1) - timeOfBeat(playing.grid, playing.beat)
          : 0,
        end: Math.round((now + length) * FILM_RATE),
        shot,
        start,
      });
      for (const { at, cue } of shot.sounds) {
        timeline.cues.push({ at: now + Math.min(at, length), cue });
      }
      now += length;
      if (playing && isPause) {
        playing.since = { at: now, beat: playing.beat };
        playing.join = "cut";
      } else if (playing) {
        playing.beat += shot.beats ?? 0;
      }
    }
  }
  stopMusic("fade");
  timeline.frames = Math.round(now * FILM_RATE);
  return timeline;
};
