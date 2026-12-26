import { describe, expect, it } from "vitest";
import { checkPlan, fitSources } from "./check-plan";
import { makeMontage } from "./montage";
import { listShots } from "./plan-schema";
import { GENRES, RECIPES } from "./recipes/recipes";
import { makeCandidate, makeFacts } from "./test-plan";

const SECONDS = 45;

describe("makeMontage", () => {
  it.each(GENRES)("makes a %s film that can be filmed, with and without a song", (genre) => {
    const recipe = RECIPES[genre];
    expect(recipe.acts.reduce((sum, { part }) => sum + part, 0)).toBeCloseTo(1);
    const candidates = Array.from({ length: 150 }, (_, index) =>
      makeCandidate(index + 1, {
        acts: [recipe.acts[index % recipe.acts.length]?.name ?? ""],
        end: 12_000,
        people: [index % 2 === 0 ? "P1" : "P2"],
      }),
    );
    const facts = makeFacts({ candidates, seconds: SECONDS });
    const [song] = Object.entries(facts.songs).map(([id, songFacts]) =>
      songFacts ? { drop: 30, facts: songFacts, id } : undefined,
    );
    for (const music of [song, undefined]) {
      const plan = makeMontage({ ...facts, recipe, song: music, title: "Test" });
      expect(checkPlan(fitSources(plan, facts), facts)).toEqual([]);
      expect(new Set(listShots(plan).map(({ moment }) => moment)).size).toBe(
        listShots(plan).length,
      );
    }
  });

  it("does not show the same scene again at once", () => {
    const candidates = Array.from({ length: 40 }, (_, index) =>
      makeCandidate(index + 1, {
        acts: RECIPES.romance.acts.map(({ name }) => name),
        day: `2026-05-01 ${10 + Math.floor(index / 10)}:0${index % 10}`,
        end: 12_000,
      }),
    );
    const facts = makeFacts({ candidates, seconds: 20 });
    const plan = makeMontage({ ...facts, recipe: RECIPES.romance, song: undefined, title: "Test" });
    const hours = listShots(plan).map(({ moment }) =>
      candidates.find(({ id }) => id === moment)?.day?.slice(11, 13),
    );
    expect(hours.length).toBeGreaterThan(3);
    expect(hours.filter((hour, index) => hour === hours[index + 1])).toEqual([]);
  });

  it("fills the length also with a few short moments from the same files", () => {
    const candidates = Array.from({ length: 8 }, (_, index) =>
      makeCandidate((index % 2) + 1, {
        end: index * 3000 + 3000,
        id: `c00${index}`,
        start: index * 3000,
      }),
    );
    const facts = makeFacts({ candidates, seconds: 12 });
    const plan = makeMontage({ ...facts, recipe: RECIPES.romance, song: undefined, title: "Test" });
    expect(checkPlan(fitSources(plan, facts), facts)).toEqual([]);
  });
});
