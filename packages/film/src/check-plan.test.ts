import { describe, expect, it } from "vitest";
import { checkPlan, fitSources } from "./check-plan";
import { listShots } from "./plan-schema";
import { makeCandidate, makeFacts, makePlan, MUSIC } from "./test-plan";

const good = [
  { beats: 4, id: "a", moment: "c001", who: ["P1"] },
  { beats: 4, id: "b", moment: "c002" },
];

type Shots = Parameters<typeof makePlan>[0];

const problemsOf = (shots: Shots, music: null | typeof MUSIC = MUSIC, seconds = 4): string =>
  checkPlan(makePlan(shots, { music }), makeFacts({ seconds }))
    .map(({ problem, shot }) => `${shot}: ${problem}`)
    .join("\n");

describe("checkPlan", () => {
  it("finds nothing wrong with a good plan", () => {
    expect(problemsOf(good)).toBe("");
  });

  it.each<[string, Shots, string]>([
    ["an unknown moment", [{ beats: 8, id: "a", moment: "c999" }], "a: There is no moment c999"],
    [
      "a person who is not there",
      [{ beats: 8, id: "a", moment: "c001", who: ["P2"] }],
      "P2 is not",
    ],
    ["an unknown person", [{ beats: 8, id: "a", moment: "c001", who: ["P7"] }], "no person P7"],
    ["the same stretch twice", good.map((shot) => ({ ...shot, moment: "c001" })), "same stretch"],
    ["the same id twice", good.map((shot) => ({ ...shot, id: "a" })), "Two shots have this id"],
    ["a moment that is too short", [{ beats: 8, from: 9, id: "a", moment: "c001" }], "has 10 s"],
    ["a shot without a length", [{ id: "a", moment: "c001" }], "Give its length"],
    ["nothing to see", [{ beats: 8, id: "a", moment: null }], "neither a moment nor a text"],
    [
      "words that nobody can read in time",
      [{ beats: 1, id: "a", moment: "c001", text: { style: "title", words: "Hello" } }],
      "cannot be read",
    ],
  ])("finds %s", (_case, shots, problem) => {
    expect(problemsOf(shots)).toContain(problem);
  });

  it("finds a wrong length and a song that is over", () => {
    expect(problemsOf(good, MUSIC, 30)).toContain("30 s were asked for");
    expect(problemsOf(good, { from: 59, song: "S1" })).toContain("is over after 62 s");
    expect(problemsOf(good, { from: 0, song: "S9" })).toContain("not in this film");
    expect(problemsOf(good, null)).toContain("No music plays here");
  });

  it("allows a repeat that is meant", () => {
    const shots = good.map((shot) => ({ ...shot, isRepeat: true, moment: "c001" }));
    expect(problemsOf(shots)).toBe("");
  });
});

describe("fitSources", () => {
  it("moves a stretch back into its moment, and a photo to its start", () => {
    const facts = makeFacts({
      candidates: [makeCandidate(1), makeCandidate(2, { end: 0, kind: "photo", rate: 0 })],
    });
    const plan = makePlan(
      good.map((shot) => ({ ...shot, from: 9.5 })),
      { music: MUSIC },
    );
    const fitted = fitSources(plan, facts);
    expect(listShots(fitted).map(({ from }) => from)).toEqual([8, 0]);
    expect(checkPlan(fitted, facts)).toEqual([]);
  });
});
