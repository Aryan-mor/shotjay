import { describe, expect, it } from "vitest";
import { isSearch, toMomentFilter } from "./moment-filter";

describe("toMomentFilter", () => {
  it("keeps what the address asks for", () => {
    const address = { kind: "photo", place: "indoor", text: "a red car", withMoods: false };
    expect(toMomentFilter(address)).toEqual(address);
  });

  it("leaves out what it does not know", () => {
    expect(toMomentFilter({ kind: "song", minQuality: "0.5", order: "random", text: "" })).toEqual(
      {},
    );
  });

  it("keeps a choice of places to search, but not all of them", () => {
    expect(toMomentFilter({ searchIn: ["speech", "song"] })).toEqual({ searchIn: ["speech"] });
    expect(toMomentFilter({ searchIn: ["name", "picture", "speech"] })).toEqual({});
    expect(toMomentFilter({ searchIn: [] })).toEqual({});
  });

  it("keeps the people, and that names are not wanted", () => {
    const address = { people: ["an id"], text: "Ann", withNames: false };
    expect(toMomentFilter(address)).toEqual(address);
    expect(toMomentFilter({ people: [], withNames: true })).toEqual({});
  });

  it("keeps whole days, not one that is still being typed", () => {
    const days = { from: "2024-05-01", to: "2024-05-02" };
    expect(toMomentFilter(days)).toEqual(days);
    expect(toMomentFilter({ from: "0002-05-01", to: "" })).toEqual({});
  });

  it("keeps labels of the right group, and marks only when they are on", () => {
    const address = { mood: "calm", onlyFavorites: true, shot: "wide" };
    expect(toMomentFilter(address)).toEqual(address);
    expect(toMomentFilter({ mood: "wide", onlyFavorites: false, onlyHidden: 1 })).toEqual({});
  });

  it("takes a number for a text, because that is how an address gives it", () => {
    expect(toMomentFilter({ text: 189 })).toEqual({ text: "189" });
  });
});

describe("isSearch", () => {
  it("tells a search from a list", () => {
    expect(isSearch(toMomentFilter({ text: "car" }))).toBe(true);
    expect(isSearch(toMomentFilter({ like: "an id" }))).toBe(true);
    expect(isSearch(toMomentFilter({ picture: "/a/car.jpg" }))).toBe(true);
    expect(isSearch(toMomentFilter({ kind: "photo" }))).toBe(false);
  });
});
