import type { Candidate } from "./candidate";
import type { FilmFacts } from "./check-plan";
import { planSchema, type FilmPlan, type FilmPlanInput } from "./plan-schema";

type ActInput = FilmPlanInput["acts"][number];
type ShotInput = ActInput["shots"][number];

/** 120 beats a minute from the first second on, for a minute. */
const SONG = { beats: Array.from({ length: 120 }, (_, beat) => 1 + beat / 2), duration: 62 };

export const makeCandidate = (index: number, change: Partial<Candidate> = {}): Candidate => ({
  acts: [],
  day: null,
  end: 10_000,
  fileId: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
  id: `c${String(index).padStart(3, "0")}`,
  isFavorite: false,
  kind: "video",
  people: ["P1"],
  quality: 0.5,
  rate: 50,
  seen: "",
  start: 0,
  why: "",
  ...change,
});

export const makeFacts = (change: Partial<FilmFacts> = {}): FilmFacts => ({
  candidates: Array.from({ length: 9 }, (_, index) => makeCandidate(index + 1)),
  people: ["P1", "P2"],
  seconds: 4,
  songs: { S1: SONG },
  ...change,
});

export const makePlan = (shots: ShotInput[], act: Partial<ActInput> = {}): FilmPlan =>
  planSchema.parse({ acts: [{ name: "one", shots, ...act }], title: "Test" });

export const MUSIC = { from: 1, song: "S1" };
