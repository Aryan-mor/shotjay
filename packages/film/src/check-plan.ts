import { secondsOf, type Candidate } from "./candidate";
import {
  LEAST_TEXT_SECONDS,
  listShots,
  sourcesOf,
  type FilmPlan,
  type Shot,
  type ShotSource,
} from "./plan-schema";
import { sourceLength } from "./playback";
import { toTimeline, type FilmSong, type TimedShot } from "./timeline";
import { FILM_RATE } from "./vocabulary";

export interface FilmFacts {
  candidates: readonly Candidate[];
  /** The short names of the people of this film. */
  people: readonly string[];
  /** The length that was asked for, in seconds. */
  seconds: number;
  songs: Readonly<Partial<Record<string, FilmSong>>>;
}

export interface PlanProblem {
  problem: string;
  /** Empty when it is about the whole plan. */
  shot: string;
}

/** A film may be this much shorter or longer than asked for. */
const LENGTH_ROOM = 0.12;
const SHORTEST_SHOT = 0.2;
/** A stretch may be this much too short, because the last picture is held. */
const HELD_SECONDS = 0.1;

const playbackOf = ({ beat, end, shot, start }: TimedShot) => ({
  beat,
  length: (end - start) / FILM_RATE,
  speed: shot.speed,
});

const round = (value: number): number => Math.floor(value * 100) / 100;

/** Moves each stretch back into its candidate where that is enough, so that no model has to do it. */
export const fitSources = (plan: FilmPlan, { candidates, songs }: FilmFacts): FilmPlan => {
  const byId = new Map(candidates.map((candidate) => [candidate.id, candidate]));
  const timed = new Map(toTimeline(plan, songs).shots.map((one) => [one.shot, one]));
  const fit = <Source extends { from: number; moment: null | string }>(
    source: Source,
    shot: TimedShot,
  ): Source => {
    const candidate = byId.get(source.moment ?? "");
    if (!candidate) {
      return source;
    }
    if (candidate.kind === "photo") {
      return { ...source, from: 0 };
    }
    const latest = secondsOf(candidate) - sourceLength(playbackOf(shot), candidate.rate);
    return { ...source, from: Math.max(Math.min(source.from, round(latest)), 0) };
  };
  const fitShot = (shot: Shot): Shot => {
    const one = timed.get(shot);
    return one
      ? { ...fit(shot, one), beside: shot.beside.map((source) => fit(source, one)) }
      : shot;
  };
  return {
    ...plan,
    acts: plan.acts.map((act) => ({ ...act, shots: act.shots.map(fitShot) })),
  };
};

interface UsedStretch {
  end: number;
  fileId: string;
  shot: string;
  start: number;
}

/** Everything that would make a bad or impossible film, in words that a model can act on. */
export const checkPlan = (plan: FilmPlan, facts: FilmFacts): PlanProblem[] => {
  const byId = new Map(facts.candidates.map((candidate) => [candidate.id, candidate]));
  const timeline = toTimeline(plan, facts.songs);
  const problems: PlanProblem[] = [];
  const used: UsedStretch[] = [];
  const add = (shot: string, problem: string): void => {
    problems.push({ problem, shot });
  };

  const checkUse = (shot: Shot, candidate: Candidate, from: number, needed: number): void => {
    const start = candidate.kind === "photo" ? 0 : candidate.start / 1000 + from;
    const end = candidate.kind === "photo" ? 1 : start + needed;
    const before = used.find(
      (one) => one.fileId === candidate.fileId && one.start < end && one.end > start,
    );
    if (before && before.shot !== shot.id && !shot.isRepeat) {
      add(shot.id, `Shows the same stretch as shot ${before.shot}. Take another one.`);
    }
    used.push({ end, fileId: candidate.fileId, shot: shot.id, start });
  };

  const checkSource = (timed: TimedShot, { from, moment, who }: ShotSource): void => {
    const { shot } = timed;
    const candidate = byId.get(moment);
    if (!candidate) {
      add(shot.id, `There is no moment ${moment}.`);
      return;
    }
    const needed = sourceLength(playbackOf(timed), candidate.rate);
    if (from + needed > secondsOf(candidate) + HELD_SECONDS) {
      add(
        shot.id,
        `Moment ${moment} has ${round(secondsOf(candidate))} s, but the shot needs ${round(needed)} s of it. Make the shot shorter or take another moment.`,
      );
    }
    for (const person of who) {
      if (!facts.people.includes(person)) {
        add(shot.id, `There is no person ${person}.`);
      } else if (!candidate.people.includes(person)) {
        add(shot.id, `${person} is not in moment ${moment}.`);
      }
    }
    checkUse(shot, candidate, from, needed);
  };

  const ids = listShots(plan).map(({ id }) => id);
  for (const id of new Set(ids.filter((one, index) => ids.indexOf(one) !== index))) {
    add(id, "Two shots have this id.");
  }
  for (const { music, name } of plan.acts) {
    if (music && !facts.songs[music.song]) {
      add("", `Act "${name}" plays the song ${music.song}, which is not in this film.`);
    }
  }
  for (const timed of timeline.shots) {
    const { beat, end, shot, start } = timed;
    const length = (end - start) / FILM_RATE;
    if (shot.beats === undefined && shot.seconds === undefined) {
      add(shot.id, "Give its length in beats, or in seconds when no music plays.");
    } else if (shot.beats !== undefined && shot.seconds === undefined && beat === 0) {
      add(shot.id, "No music plays here, so give its length in seconds.");
    }
    if (length < SHORTEST_SHOT) {
      add(shot.id, "Too short to be seen.");
    }
    if (shot.moment === null && !shot.text) {
      add(shot.id, "Has neither a moment nor a text.");
    }
    if (shot.text && length < LEAST_TEXT_SECONDS[shot.text.style]) {
      add(shot.id, `Its text cannot be read in ${round(length)} s.`);
    }
    for (const source of sourcesOf(shot)) {
      checkSource(timed, source);
    }
  }
  for (const { from, seconds, song } of timeline.music) {
    const { duration = 0 } = facts.songs[song] ?? {};
    if (from + seconds > duration) {
      add("", `The song ${song} is over after ${round(duration)} s. Start it earlier.`);
    }
  }
  const length = timeline.frames / FILM_RATE;
  if (Math.abs(length - facts.seconds) > facts.seconds * LENGTH_ROOM) {
    add("", `The film is ${round(length)} s long. ${facts.seconds} s were asked for.`);
  }
  return problems;
};
