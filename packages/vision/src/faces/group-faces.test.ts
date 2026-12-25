import { describe, expect, it } from "vitest";
import {
  groupFaces,
  guessSamePeople,
  joinGroups,
  type FaceGroup,
  type FaceToGroup,
} from "./group-faces";

const face = (
  id: string,
  vector: readonly number[],
  changes: Partial<FaceToGroup> = {},
): FaceToGroup => ({
  id,
  picture: id,
  score: 0.9,
  sharpness: 50,
  side: 80,
  turn: 0,
  vector: Float32Array.from(vector),
  ...changes,
});

const members = (groups: readonly FaceGroup[]) => groups.map(({ faces }) => faces.toSorted());

describe("joinGroups", () => {
  it("remembers who was rejected after that group went into another", () => {
    const groupFor = (id: string, size: number, not: string[] = []): FaceGroup => ({
      faces: Array.from({ length: size }, (_, index) => `${id}${index}`),
      id,
      not: new Set(not),
      pictures: new Set([id]),
      sum: Float32Array.from([size, 0]),
    });
    const groups = [groupFor("c", 3), groupFor("b", 2), groupFor("a", 1, ["b"])];
    expect([...joinGroups(groups)]).toEqual([["b", "c"]]);
    expect(groups.map(({ id }) => id)).toEqual(["c", "a"]);
  });
});

describe("groupFaces", () => {
  it("puts alike faces together and keeps the others apart", () => {
    const groups = groupFaces([face("a", [1, 0]), face("b", [0, 1]), face("c", [0.9, 0.1])], []);
    expect(members(groups)).toEqual([["a", "c"], ["b"]]);
  });

  it("never puts two faces of one picture in one group", () => {
    const groups = groupFaces(
      [face("a", [1, 0], { picture: "one" }), face("b", [1, 0], { picture: "one" })],
      [],
    );
    expect(groups).toHaveLength(2);
  });

  it("does not let a turned, small or unsure face make a group", () => {
    const faces = [
      face("turned", [1, 0], { turn: 0.6 }),
      face("small", [1, 0], { side: 32 }),
      face("unsure", [1, 0], { score: 0.75 }),
    ];
    expect(groupFaces(faces, [])).toEqual([]);
  });

  it("lets a weak face join a group of three", () => {
    const faces = ["a", "b", "c"].map((id) => face(id, [1, 0]));
    const groups = groupFaces([...faces, face("weak", [1, 0], { side: 32 })], []);
    expect(members(groups)).toEqual([["a", "b", "c", "weak"]]);
  });

  it("does not give a new group the id of the group its first face was taken out of", () => {
    const groups = groupFaces([face("a", [1, 0], { not: new Set(["a"]) })], []);
    expect(groups[0]?.id).not.toBe("a");
  });

  it("adds new faces to the groups that are there", () => {
    const groups = groupFaces([face("a", [1, 0])], []);
    expect(members(groupFaces([face("b", [1, 0])], groups))).toEqual([["a", "b"]]);
  });

  it("keeps a face out of a group the user took it out of", () => {
    const groups = groupFaces([face("a", [1, 0])], []);
    groupFaces([face("b", [1, 0], { not: new Set(["a"]) })], groups);
    expect(members(groups)).toEqual([["a"], ["b"]]);
  });

  it("joins alike groups, but never two names", () => {
    const groups = [...groupFaces([face("a", [1, 0])], []), ...groupFaces([face("b", [1, 0])], [])];
    expect(joinGroups(groups)).toEqual(new Map([["b", "a"]]));
    const named = [
      ...groupFaces([face("c", [1, 0])], []),
      ...groupFaces([face("d", [1, 0])], []),
    ].map((group) => ({ ...group, name: group.id }));
    expect(joinGroups(named).size).toBe(0);
  });

  it("keeps the name when a larger group without one takes the named one in", () => {
    const [named] = groupFaces([face("a", [1, 0])], []);
    const [large] = groupFaces([face("b", [1, 0]), face("c", [1, 0])], []);
    const groups = [large, named].flatMap((group) => group ?? []);
    Object.assign(named ?? {}, { name: "Ann" });
    expect(joinGroups(groups)).toEqual(new Map([["b", "a"]]));
  });

  it("never joins a hidden group", () => {
    const groups = [...groupFaces([face("a", [1, 0])], []), ...groupFaces([face("b", [1, 0])], [])];
    Object.assign(groups[0] ?? {}, { isHidden: true });
    expect(joinGroups(groups).size).toBe(0);
  });
});

/** A group of so many faces that all look the same way, each in its own picture. */
const group = (id: string, vector: readonly number[], size = 5): FaceGroup => ({
  faces: Array.from({ length: size }, (_, index) => `${id}${index}`),
  id,
  not: new Set(),
  pictures: new Set(Array.from({ length: size }, (_, index) => `${id}${index}`)),
  sum: Float32Array.from(vector, (value) => value * size),
});

describe("joinGroups", () => {
  it("lets one shared picture among many pass, but not one among few", () => {
    const shared = (size: number): number => {
      const one = group("a", [1, 0], size);
      const other = group("b", [1, 0], size);
      other.pictures.delete("b0");
      other.pictures.add("a0");
      return joinGroups([one, other]).size;
    };
    expect(shared(100)).toBe(1);
    expect(shared(10)).toBe(0);
  });
});

describe("guessSamePeople", () => {
  it("asks about groups that are close, a named person first", () => {
    const groups = [
      group("large", [0.8, 0.6], 9),
      group("ann", [1, 0]),
      group("other", [0.8, 0.6]),
    ];
    expect(guessSamePeople(groups, new Set(["ann"]))).toEqual([
      { into: "ann", one: "large" },
      { into: "ann", one: "other" },
    ]);
  });

  it("does not ask about people who are not alike, or who the user told apart", () => {
    const apart = { ...group("b", [1, 0]), not: new Set(["a"]) };
    expect(guessSamePeople([group("a", [1, 0]), apart], new Set())).toEqual([]);
    expect(guessSamePeople([group("a", [1, 0]), group("b", [0, 1])], new Set())).toEqual([]);
  });
});
