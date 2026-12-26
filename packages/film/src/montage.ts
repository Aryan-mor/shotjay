import { nearestBeat } from "./beat-grid";
import { secondsOf, type Candidate } from "./candidate";
import { planSchema, type FilmPlan, type FilmPlanInput } from "./plan-schema";
import type { Recipe, RecipeAct } from "./recipes/recipe";
import type { FilmSong } from "./timeline";

interface MontageParts {
  candidates: readonly Candidate[];
  people: readonly string[];
  recipe: Recipe;
  /** The length of the film. */
  seconds: number;
  /** The song with the second at which it gets loud, if it does. */
  song: undefined | { drop: number; facts: FilmSong; id: string };
  title: string;
}

type ShotInput = FilmPlanInput["acts"][number]["shots"][number];

const DEFAULT_BEAT = 0.5;
/** Files and scenes that were just shown are left alone for so many shots. */
const REST = 3;

const pick = <Item>(items: readonly [Item, ...Item[]], index: number): Item =>
  items[index % items.length] ?? items[0];

/** Pictures of the same ten minutes mostly show the same scene. */
const isSameScene = ({ day }: Candidate, other: Candidate): boolean =>
  day !== null && day.slice(0, -1) === other.day?.slice(0, -1);

const beatLength = ({ beats }: FilmSong): number =>
  ((beats.at(-1) ?? 0) - (beats[0] ?? 0)) / Math.max(beats.length - 1, 1);

/** Starts the song so that its loud part comes with the act that has the shortest shots. */
const songStart = ({ recipe, seconds, song }: MontageParts): number => {
  if (!song) {
    return 0;
  }
  const paces = recipe.acts.map(({ beats }) => beats[0] + beats[1]);
  const loudAct = paces.indexOf(Math.min(...paces));
  const before = recipe.acts.slice(0, loudAct).reduce((sum, { part }) => sum + part, 0) * seconds;
  const latest = Math.max(song.facts.duration - seconds - 1, 0);
  const start = Math.min(Math.max(song.drop - before, 0), latest);
  return song.facts.beats[nearestBeat(song.facts.beats, start)] ?? 0;
};

/** A plan without any model: good pictures of the right people, on the beat, in the recipe's order. */
export const makeMontage = (parts: MontageParts): FilmPlan => {
  const { candidates, people, recipe, seconds, song, title } = parts;
  const beat = song ? beatLength(song.facts) : DEFAULT_BEAT;
  const used = new Set<string>();
  const recent: Candidate[] = [];
  let count = 0;

  const take = (act: RecipeAct, needed: number): Candidate | undefined => {
    const wanted = people.length > 0 ? people[count % people.length] : undefined;
    const free = candidates.filter((one) => !used.has(one.id) && secondsOf(one) >= needed);
    const rested = free.filter(({ fileId }) => recent.every((one) => one.fileId !== fileId));
    const others = rested.filter((one) => !recent.some((before) => isSameScene(one, before)));
    const isOfAct = (one: Candidate): boolean => one.acts.includes(act.name);
    const isWanted = (one: Candidate): boolean =>
      isOfAct(one) && (!wanted || one.people.includes(wanted));
    return (
      others.find(isWanted) ??
      others.find(isOfAct) ??
      rested.find(isWanted) ??
      rested.find(isOfAct) ??
      rested[0] ??
      free[0]
    );
  };

  const toShot = (act: RecipeAct, index: number, beats: number): ShotInput | undefined => {
    const candidate = take(act, beats * beat * (act.speeds.includes("fast") ? 1.35 : 1));
    if (!candidate) {
      return undefined;
    }
    used.add(candidate.id);
    recent.push(candidate);
    if (recent.length > REST) {
      recent.shift();
    }
    count += 1;
    const room = secondsOf(candidate) - beats * beat;
    return {
      camera: pick(act.cameras, index),
      frame: candidate.people.length > 0 ? pick(act.frames, index) : "full",
      from: Number.isFinite(room) ? Math.floor(room * 50) / 100 : 0,
      id: `s${count}`,
      look: pick(act.looks, index),
      moment: candidate.id,
      speed: pick(act.speeds, index),
      transition: pick(act.transitions, index === 0 ? 0 : 1 + (index % act.transitions.length)),
      who: candidate.people.filter((person) => people.includes(person)).slice(0, 2),
      ...(song ? { beats } : { seconds: beats * beat }),
    };
  };

  // What one act has no pictures for is left to the next one.
  let left = 0;
  const acts = recipe.acts.map((act, position) => {
    const shots: ShotInput[] = [];
    left += Math.round((act.part * seconds) / beat);
    const [shortest, longest] = act.beats;
    const addShot = (beats: number): boolean => {
      const shot = toShot(act, shots.length, beats);
      if (shot) {
        shots.push(shot);
        left -= beats;
      }
      return shot !== undefined;
    };
    const wishedBeats = (): number => {
      const wish = shortest + ((shots.length * 2) % (longest - shortest + 1));
      return left - wish < shortest ? left : wish;
    };
    while (left > 0 && (addShot(wishedBeats()) || addShot(Math.min(shortest, left)))) {
      // Each round adds a shot, until the act is full or nothing is left to show.
    }
    return {
      name: act.name,
      ...(position === 0 && song && { music: { from: songStart(parts), song: song.id } }),
      shots,
    };
  });
  return planSchema.parse({
    acts: acts.filter(({ shots }) => shots.length > 0),
    bars: recipe.bars,
    title,
  });
};
