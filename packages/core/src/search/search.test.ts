import { mkdir } from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { makeColor } from "@packages/media/test-media";
import { createTestLibrary, type TestLibrary } from "../test-library";

let library: TestLibrary;

afterEach(async () => {
  await library.dispose();
});

const start = async (options?: { hasModel: boolean }): Promise<void> => {
  library = await createTestLibrary(options);
  await mkdir(path.join(library.footage, "Garden"));
  await Promise.all(
    ["red", "green", "blue", "Garden/yellow"].map((place) =>
      makeColor(path.join(library.footage, `${place}.jpg`), path.basename(place)),
    ),
  );
  const { id } = await library.run("sources.add", { path: library.footage });
  await library.settle();
  await library.run("sources.start", { id });
  await library.settle();
};

const namesOf = async (ids: readonly { id: string }[]): Promise<string[]> => {
  const moments = await library.run("moments.read", { ids: ids.map(({ id }) => id) });
  return ids.map(({ id }) => moments.find((moment) => moment.id === id)?.name ?? "");
};

const search = async (text: string) => {
  const { found, moods } = await library.run("moments.search", { text });
  return { moods, names: await namesOf(found), reasons: found.map(({ reasons }) => reasons) };
};

describe("search", () => {
  it("puts the picture that fits first and says why", async () => {
    await start();
    const { names, reasons } = await search("green");
    expect(names[0]).toBe("green.jpg");
    // The name fits too, but a name alone would not say "picture".
    expect(reasons[0]).toEqual(["name", "picture"]);
    expect(names).toHaveLength(4);
  });

  it("finds a file by the beginning of its name, and a folder", async () => {
    await start();
    expect((await search("yell")).names[0]).toBe("yellow.jpg");
    const garden = await search("garden");
    expect(garden.names[0]).toBe("yellow.jpg");
    expect(garden.reasons[0]).toEqual(["folder", "picture"]);
  });

  it("keeps to the filter", async () => {
    await start();
    const { found } = await library.run("moments.search", { folder: "Garden", text: "red" });
    expect(await namesOf(found)).toEqual(["yellow.jpg"]);
    expect(await library.run("moments.count", { place: "outdoor" })).toMatchObject({ total: 0 });
  });

  it("looks only where it is asked to", async () => {
    await start();
    const byName = await library.run("moments.search", { searchIn: ["name"], text: "green" });
    expect(await namesOf(byName.found)).toEqual(["green.jpg"]);
    const byPicture = await library.run("moments.search", { searchIn: ["picture"], text: "green" });
    expect(byPicture.found.map(({ reasons }) => reasons)).toEqual(Array(4).fill(["picture"]));
    const byWord = await library.run("moments.search", { searchIn: ["name"], text: "شاد" });
    expect(byWord.moods).toEqual([]);
  });

  it("tells which mood it understood", async () => {
    await start();
    expect((await search("شاد")).moods).toEqual(["joyful"]);
  });

  it("finds moments that look like another one", async () => {
    await start();
    const { found } = await library.run("moments.search", { text: "yellow" });
    const [yellow] = found;
    const similar = await library.run("moments.similar", { id: yellow?.id ?? "" });
    const names = await namesOf(similar);
    expect(names).toHaveLength(3);
    expect(names).not.toContain("yellow.jpg");
    expect(names.at(-1)).toBe("blue.jpg");
  });

  it("finds moments that look like a picture of the user", async () => {
    await start();
    const file = path.join(library.root, "wanted.png");
    await makeColor(file, "blue");
    const found = await library.run("moments.like-picture", { file });
    expect((await namesOf(found))[0]).toBe("blue.jpg");
    expect(found.map(({ reasons }) => reasons)).toEqual(Array(4).fill(["picture"]));
  });

  it("takes only a picture to look for", async () => {
    await start();
    const file = path.join(library.root, "notes.txt");
    await expect(library.run("moments.like-picture", { file })).rejects.toThrow("picture file");
  });

  it("works by name without the model, and by picture as soon as it is there", async () => {
    await start({ hasModel: false });
    expect(await library.run("indexing.status", {})).toMatchObject({
      percent: 100,
      steps: { embed: { waiting: 4 } },
      waiting: 0,
    });
    expect(await search("red")).toMatchObject({ names: ["red.jpg"], reasons: [["name"]] });
    await library.run("model.download", { model: "search" });
    await expect
      .poll(() => library.run("model.state", { model: "search" }))
      .toMatchObject({ status: "ready" });
    await library.settle();
    expect((await search("red")).names).toHaveLength(4);
  });

  it("notices files that were indexed after the first search", async () => {
    await start();
    expect((await search("red")).names).toHaveLength(4);
    await makeColor(path.join(library.footage, "late.jpg"), "orange");
    const [source] = await library.run("sources.list", {});
    await library.run("sources.scan", { id: source?.id ?? "" });
    await library.settle();
    expect((await search("red")).names).toContain("late.jpg");
  });

  it("goes on with names when the model stops working", async () => {
    await start();
    library.breakModel();
    expect(await search("green")).toMatchObject({ names: ["green.jpg"], reasons: [["name"]] });
    expect(await library.run("model.state", { model: "search" })).toMatchObject({
      problem: "The search model could not be used.",
      status: "broken",
    });
  });

  it("does the rest of the indexing when the model does not work", async () => {
    library = await createTestLibrary();
    library.breakModel();
    await makeColor(path.join(library.footage, "red.jpg"), "red");
    const { id } = await library.run("sources.add", { path: library.footage });
    await library.settle();
    await library.run("sources.start", { id });
    await library.settle();
    expect(await library.run("indexing.status", {})).toMatchObject({
      failed: 0,
      percent: 100,
      problem: "",
      steps: { embed: { waiting: 1 } },
    });
    expect((await search("red")).names).toEqual(["red.jpg"]);
  });
});
