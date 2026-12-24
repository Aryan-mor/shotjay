import { describe, expect, it } from "vitest";
import { LIBRARY, SECTION_GROUPS } from "./sections";

const SECTIONS = SECTION_GROUPS.flatMap(({ sections }) => [...sections]);

describe("sections", () => {
  it("gives every section its own address", () => {
    const paths = SECTIONS.map(({ path }) => path);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it("opens the library first", () => {
    expect(SECTIONS[0]).toBe(LIBRARY);
    expect(LIBRARY.path).toBe("/");
  });
});
