import { mkdir } from "node:fs/promises";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { addSonyMetadata, makeClip } from "@packages/media/test-media";
import { createTestLibrary, type TestLibrary } from "../test-library";

let library: TestLibrary;

beforeEach(async () => {
  library = await createTestLibrary();
});

afterEach(async () => {
  await library.dispose();
});

describe("sources.add", () => {
  it("refuses folders that would be indexed twice", async () => {
    const inner = path.join(library.footage, "inner");
    await mkdir(inner);
    await library.run("sources.add", { path: library.footage });
    await expect(library.run("sources.add", { path: library.footage })).rejects.toThrow(
      "already in the library",
    );
    await expect(library.run("sources.add", { path: inner })).rejects.toThrow("overlaps");
    await mkdir(`${library.footage}-2`);
    await library.run("sources.add", { path: `${library.footage}-2` });
    expect(await library.run("sources.list", {})).toHaveLength(2);
  });

  it.each([
    ["the folder of the library", "library"],
    ["a folder around the library", ""],
    ["a folder that does not exist", "nowhere"],
  ])("refuses %s", async (_case, name) => {
    await expect(
      library.run("sources.add", { path: path.join(library.root, name) }),
    ).rejects.toThrow(/saves its own library|could not be opened/);
  });

  it("forgets a removed folder and its files", async () => {
    await makeClip(path.join(library.footage, "a.mp4"));
    const { id } = await library.run("sources.add", { path: library.footage });
    await library.settle();
    await library.run("sources.remove", { id });
    expect(await library.run("sources.list", {})).toEqual([]);
    expect(await library.run("indexing.status", {})).toMatchObject({ done: 0, waiting: 0 });
  });
});

describe("color profiles", () => {
  it("uses the clip's own choice, then the camera's mark, then the choice for the folder", async () => {
    const clip = (name: string): string => path.join(library.footage, name);
    await makeClip(clip("marked.mp4"));
    await addSonyMetadata(clip("marked.mp4"), "rec709");
    await makeClip(clip("plain-1.mp4"), 1);
    await makeClip(clip("plain-2.mp4"), 2);
    const { id: sourceId } = await library.run("sources.add", { path: library.footage });
    await library.settle();
    const profiles = async () => {
      const { files } = await library.run("files.list", { folder: "", page: 0, sourceId });
      return files.map(({ profile }) => profile);
    };
    expect(await profiles()).toEqual(["normal", null, null]);

    await library.run("folders.setColor", { folder: "", profile: "dji-flat", sourceId });
    expect(await profiles()).toEqual(["normal", "dji-flat", "dji-flat"]);

    const { files } = await library.run("files.list", { folder: "", page: 0, sourceId });
    for (const { id, name } of files) {
      if (name !== "plain-1.mp4") {
        await library.run("files.setColor", { id, profile: "s-log3" });
      }
    }
    expect(await profiles()).toEqual(["s-log3", "dji-flat", "s-log3"]);

    await library.run("folders.setColor", { folder: "", profile: null, sourceId });
    const [source] = await library.run("sources.list", {});
    expect(source?.folders).toMatchObject([
      { clipsWithoutMark: 2, clipsWithoutProfile: 1, profiles: { "s-log3": 2 } },
    ]);
  });
});
