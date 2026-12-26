import { describe, expect, it } from "vitest";
import { planSchema } from "./plan-schema";
import { makeFacts, makePlan, MUSIC } from "./test-plan";
import { toTimeline } from "./timeline";

const { songs } = makeFacts();

describe("toTimeline", () => {
  it("cuts on the beat, also after hundreds of cuts", () => {
    const beats = Array.from({ length: 200 }, (_, beat) => beat * 0.4683);
    const shots = Array.from({ length: 150 }, (_, index) => ({
      beats: 1,
      id: `s${index}`,
      moment: "c001",
    }));
    const plan = makePlan(shots, { music: { from: 0, song: "S1" } });
    const timeline = toTimeline(plan, { S1: { beats, duration: 100 } });
    for (const [index, { end, start }] of timeline.shots.entries()) {
      expect(Math.abs(start / 25 - (beats[index] ?? 0))).toBeLessThanOrEqual(0.0201);
      expect(timeline.shots[index + 1]?.start ?? end).toBe(end);
    }
  });

  it("stops the music for a shot with seconds and goes on at the same beat", () => {
    const plan = makePlan(
      [
        { beats: 4, id: "a", moment: "c001" },
        { id: "b", moment: "c002", seconds: 1 },
        { beats: 2, id: "c", moment: "c003" },
      ],
      { music: MUSIC },
    );
    expect(toTimeline(plan, songs).music).toMatchObject([
      { at: 0, end: "tape-stop", from: 1, seconds: 2 },
      { at: 3, end: "fade", from: 3, join: "cut", seconds: 1 },
    ]);
  });

  it("places sounds, and silence after an act without music", () => {
    const plan = planSchema.parse({
      acts: [
        { music: MUSIC, name: "loud", shots: [{ beats: 2, id: "a", moment: "c001" }] },
        {
          music: null,
          name: "quiet",
          shots: [{ id: "b", moment: "c002", seconds: 2, sounds: [{ at: 0.5, cue: "boom" }] }],
        },
      ],
      title: "Test",
    });
    const timeline = toTimeline(plan, songs);
    expect(timeline).toMatchObject({ cues: [{ at: 1.5, cue: "boom" }], frames: 75 });
    expect(timeline.music).toMatchObject([{ end: "cut", seconds: 1 }]);
  });
});
