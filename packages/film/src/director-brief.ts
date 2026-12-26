import { z } from "zod";
import { nearestBeat, type BeatGrid } from "./beat-grid";
import { secondsOf, type Candidate } from "./candidate";
import type { FilmFacts } from "./check-plan";
import { planSchema } from "./plan-schema";
import type { Recipe } from "./recipes/recipe";

export interface BriefSong {
  beats: BeatGrid;
  /** In seconds. */
  duration: number;
  energy: readonly number[];
  id: string;
  rises: readonly number[];
  tempo: number;
  title: string;
}

export interface BriefParts {
  facts: FilmFacts;
  recipe: Recipe;
  songs: readonly BriefSong[];
  wish: string;
}

const RULES = [
  "You direct a short film from footage that exists already. Nobody can film anything new.",
  "Answer with one plan. The renderer knows only the words of the plan format and follows them exactly.",
  "The film has no camera sound: only the songs and the sounds of the plan. Nobody is heard speaking.",
  "Cut on the music. Give lengths in beats while a song plays. A shot in `seconds` stops the song for so long, and it goes on where it stopped.",
  "Let the strongest moment of the story meet a rise of the song.",
  "Take each stretch only once. Set `isRepeat` for a repetition on purpose.",
  "`from` and the length must stay inside of the moment. Slow motion only works for moments with 50 or more pictures a second.",
  "`who` are the people the camera follows, and they must be in the moment. `frame` is how near they are. Use `full` for landscapes and groups.",
  "Vary frame, camera and place from shot to shot. Do not cut between two nearly equal pictures.",
  "All words in the picture are English. Write {P1} for the name of person P1. Few words, large effect.",
  "Say in `why` in a few words what each shot is for.",
];

const WORDS = [
  "frame: face, close, medium, wide = nearer to farther around the people. full = the whole picture.",
  "camera: push-in and pull-out are gentle, long-push goes far in, drift slides, pulse beats with the music, shake trembles, still stands.",
  "speed: ramp begins normal and gets slow, loop goes back and forth on the beat, freeze stands still.",
  "look: natural, warm, dream (soft and bright), faded, noir (black and white), cold, fire, night-vision (green), old-film (1920).",
  "transition is how a shot begins: cut, dissolve, flash (white), leak (warm light), black (fades in), whip, iris (a circle opens).",
  "text style: title (large), elegant (romantic), name-card (a name in huge letters with a line), subtitle, meter (a bar, with words such as SERIOUSNESS 80%), intertitle (a card of a silent film, for a shot with moment null).",
  "`place` moves the words of title and elegant to the top or the bottom, away from faces.",
  "beside puts one or two more moments next to the first one.",
];

const round = (value: number): number => Math.round(value * 100) / 100;

const describeCandidate = (candidate: Candidate): string => {
  const { acts, day, id, isFavorite, kind, people, quality, rate, seen, why } = candidate;
  return [
    id,
    kind === "photo" ? "photo" : `video ${round(secondsOf(candidate))}s ${Math.round(rate)}fps`,
    people.join("+") || "nobody known",
    `quality ${quality === null ? "?" : round(quality)}`,
    ...(isFavorite ? ["FAVORITE"] : []),
    ...(day ? [day] : []),
    ...(acts.length > 0 ? [`for: ${acts.join(", ")}`] : []),
    seen || `found with: ${why}`,
  ].join(" | ");
};

/** One digit for each beat, in groups of eight, so that a model can count them. */
const energyLine = (energy: readonly number[]): string =>
  energy
    .join("")
    .replaceAll(/(.{8})/g, "$1 ")
    .trim();

const describeRise = (beats: BeatGrid, rise: number): string =>
  `${round(rise)} s (beat ${nearestBeat(beats, rise)})`;

const describeSong = ({ beats, duration, energy, id, rises, tempo, title }: BriefSong): string =>
  [
    `${id} "${title}", ${round(duration)} s, ${round(tempo)} beats a minute, first beat at ${round(beats[0] ?? 0)} s.`,
    `Rises at ${rises.map((rise) => describeRise(beats, rise)).join(", ") || "none"}. Count the beats of your shots so that a cut is on one of them.`,
    `Energy of each beat from 0 to 9: ${energyLine(energy)}`,
  ].join("\n");

const describeRecipe = ({ acts, music, rules, summary, title }: Recipe): string =>
  [
    `${title}: ${summary}`,
    `Music: ${music}`,
    ...rules.map((rule) => `- ${rule}`),
    ...acts.map(
      ({ beats, cameras, frames, looks, name, note, part, speeds, transitions }) =>
        `Act "${name}", about ${Math.round(part * 100)}% of the film. ${note} Shots of ${beats[0]} to ${beats[1]} beats. frame ${frames.join("/")}, camera ${cameras.join("/")}, look ${looks.join("/")}, speed ${speeds.join("/")}, transition ${transitions.join("/")}.`,
    ),
  ].join("\n");

const section = (title: string, content: string): string => `## ${title}\n${content}`;

/** What stays the same for every film, so that a service can keep it in its cache. */
export const directorRules = (): string =>
  [
    section("Your work", RULES.map((rule) => `- ${rule}`).join("\n")),
    section("The words of a plan", WORDS.map((word) => `- ${word}`).join("\n")),
    section(
      "The format of a plan, as a JSON schema",
      JSON.stringify(z.toJSONSchema(planSchema, { io: "input" })),
    ),
  ].join("\n\n");

/** What a director has to know about one film. It holds no names and no paths. */
export const filmBrief = ({ facts, recipe, songs, wish }: BriefParts): string =>
  [
    section(
      "The wish",
      `${wish || "Nothing special."}\nThe film is ${facts.seconds} s long. People in it: ${facts.people.join(", ") || "nobody special"}.`,
    ),
    section("The genre, as a guide and not as a law", describeRecipe(recipe)),
    section(
      "The songs",
      songs.map(describeSong).join("\n\n") || "None. Give all lengths in seconds.",
    ),
    section("The moments", facts.candidates.map(describeCandidate).join("\n")),
  ].join("\n\n");
