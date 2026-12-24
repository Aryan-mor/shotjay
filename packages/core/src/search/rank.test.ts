import { describe, expect, it } from "vitest";
import { fileIdSchema } from "@packages/db/files/file-schema";
import { momentIdSchema } from "@packages/db/moments/moment-schema";
import type { Candidate } from "@packages/db/moments/query";
import { rate, spreadOut, takeBest, type Ranked } from "./rank";
import type { Match } from "./vector-index";

const idOf = (number: number): string =>
  `00000000-0000-4000-8000-${String(number).padStart(12, "0")}`;

const candidate = (number: number, { file = number, quality = 0.8 } = {}): Candidate => ({
  camera: null,
  fileId: fileIdSchema.parse(idOf(file)),
  folder: "",
  id: momentIdSchema.parse(idOf(number)),
  name: "",
  quality,
});

/** Each angle gives another picture. */
const match = (score: number, angle: number): Match => ({
  score,
  vector: Float32Array.of(Math.cos(angle), Math.sin(angle)),
});

const none = { mood: undefined, name: undefined, picture: undefined };

const rank = (items: readonly (Ranked | undefined)[]): string[] =>
  spreadOut(
    takeBest(
      items.flatMap((item) => item ?? []),
      10,
    ),
  ).map(({ id }) => id);

describe("ranking", () => {
  it("leaves out what nothing speaks for", () => {
    expect(rate(candidate(1), none)).toBeUndefined();
  });

  it("puts a file with the typed name before every picture", () => {
    const named = rate(candidate(1), { ...none, name: { isSure: true, part: "name" } });
    const seen = rate(candidate(2), { ...none, picture: match(6, 0) });
    expect(rank([seen, named])).toEqual([idOf(1), idOf(2)]);
  });

  it("moves poor moments down but keeps them", () => {
    const poor = rate(candidate(1, { quality: 0 }), { ...none, picture: match(3, 0) });
    const good = rate(candidate(2), { ...none, picture: match(2.5, 1) });
    expect(rank([poor, good])).toEqual([idOf(2), idOf(1)]);
  });

  it("adds the mood to the picture", () => {
    const both = rate(candidate(1), { ...none, mood: match(2, 0), picture: match(2, 0) });
    const one = rate(candidate(2), { ...none, picture: match(3, 1) });
    expect(both?.reasons).toEqual(["picture", "mood"]);
    expect(rank([one, both])).toEqual([idOf(1), idOf(2)]);
  });

  it("lets something else come between many moments of one clip", () => {
    const clip = [1, 2, 3, 4].map((number) =>
      rate(candidate(number, { file: 9 }), { ...none, picture: match(3 - number / 100, number) }),
    );
    const other = rate(candidate(5), { ...none, picture: match(2.8, 0) });
    expect(rank([...clip, other])).toEqual([1, 2, 5, 3, 4].map(idOf));
  });
});
