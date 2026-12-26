import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { COMMAND_LIST } from "./commands";
import { libraryFolderProblem } from "./library/library-folder";
import { createTestLibrary, type TestLibrary } from "./test-library";

let library: TestLibrary;

beforeEach(async () => {
  library = await createTestLibrary();
});

afterEach(async () => {
  await library.dispose();
});

describe("commands", () => {
  it("lets agents read, change reels, films and songs, suggest labels, and nothing else", () => {
    const forAgents = COMMAND_LIST.filter(({ agents }) => agents);
    expect(forAgents.length).toBeGreaterThan(0);
    const changes = forAgents.filter(({ effect }) => effect !== "read");
    expect(changes.every(({ effect }) => effect === "write")).toBe(true);
    const others = changes
      .map(({ name }) => name)
      .filter((name) => !/^(?:films|reels|songs)\./.test(name));
    expect(others).toEqual(["moments.suggest-labels"]);
  });

  it("explains a wrong name and a wrong input", async () => {
    // @ts-expect-error -- a caller outside of TypeScript can send this
    await expect(library.run("toString", {})).rejects.toThrow("Unknown command");
    await expect(library.run("sources.add", { path: "not/absolute" })).rejects.toThrow(
      "Choose a folder",
    );
  });
});

describe("libraryFolderProblem", () => {
  it("accepts a library, an empty and a new folder, and nothing inside footage", () => {
    const { footage, root } = library;
    expect(libraryFolderProblem(path.join(root, "library"), [footage])).toBe("");
    expect(libraryFolderProblem(path.join(root, "new"), [footage])).toBe("");
    expect(libraryFolderProblem(root, [])).toContain("already holds other files");
    expect(libraryFolderProblem(footage, [])).toBe("");
    expect(libraryFolderProblem(footage, [footage])).toContain("part of your footage");
    expect(libraryFolderProblem(path.join(footage, "x"), [footage])).toContain("never writes");
  });
});
