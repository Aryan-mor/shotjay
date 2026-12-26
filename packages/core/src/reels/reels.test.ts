import { readFile } from "node:fs/promises";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { identifyFile } from "@packages/media/identify/identify-file";
import { makeFilm, makePhoto } from "@packages/media/test-media";
import { createTestLibrary, type TestLibrary } from "../test-library";

let library: TestLibrary;

beforeEach(async () => {
  library = await createTestLibrary();
  await makeFilm(path.join(library.footage, "film.mp4"));
  await makePhoto(path.join(library.footage, "photo.jpg"));
  const { id } = await library.run("sources.add", { path: library.footage });
  await library.settle();
  await library.run("sources.start", { id });
  await library.settle();
});

afterEach(async () => {
  await library.dispose();
});

const makeReel = async () => {
  const id = await library.run("reels.create", { name: "Film" });
  const moments = await library.run("moments.find", {});
  for (const momentId of [moments[0], moments.at(-1)]) {
    if (momentId) {
      await library.run("reels.add", { id, momentId });
    }
  }
  return id;
};

const itemsOf = async (id: Awaited<ReturnType<typeof makeReel>>) =>
  (await library.run("reels.read", { id })).items;

describe("reels", () => {
  it("keeps the order and the range the user chose", async () => {
    const id = await makeReel();
    const [film, photo] = await itemsOf(id);
    if (!film || !photo) {
      throw new Error("The reel has no items");
    }
    expect([film.kind, photo.kind]).toEqual(["video", "photo"]);
    expect(film.picture).not.toBeNull();

    await library.run("reels.set-range", { end: 4000, itemId: film.id, start: 1000 });
    await library.run("reels.reorder", { id, itemIds: [photo.id, film.id] });
    const [first, second] = await itemsOf(id);
    expect(first?.id).toBe(photo.id);
    expect(second).toMatchObject({ end: 4000, start: 1000 });

    await library.run("reels.remove-item", { itemId: photo.id });
    expect(await itemsOf(id)).toHaveLength(1);
    expect(await library.run("reels.list", {})).toMatchObject([{ items: 1, length: 3000 }]);
  });

  it("does not change when its file is split again", async () => {
    const id = await makeReel();
    const [before] = await itemsOf(id);
    if (!before) {
      throw new Error("The reel has no items");
    }
    // Another color means new pictures, and so new moments.
    await library.run("files.setColor", { id: before.fileId, profile: "s-log3" });
    await library.settle();
    const [after] = await itemsOf(id);
    expect(after?.momentId).not.toBe(before.momentId);
    expect(after).toMatchObject({ end: before.end, id: before.id, start: before.start });
    expect(after?.picture).not.toBeNull();
  });

  it("rejects a wrong range and a wrong order", async () => {
    const id = await makeReel();
    const [film, photo] = await itemsOf(id);
    if (!film || !photo) {
      throw new Error("The reel has no items");
    }
    const setRange = (itemId: typeof film.id, start: number, end: number) =>
      library.run("reels.set-range", { end, itemId, start });
    await expect(setRange(film.id, 2000, 2000)).rejects.toThrow("after the start");
    await expect(setRange(film.id, 0, 60_000)).rejects.toThrow("end of the video");
    await expect(setRange(photo.id, 0, 1000)).rejects.toThrow("photo");
    await expect(library.run("reels.reorder", { id, itemIds: [film.id, film.id] })).rejects.toThrow(
      "changed",
    );
  });

  it("writes every format to a new file", async () => {
    const id = await makeReel();
    const first = await library.run("reels.export", { format: "otio", id });
    const second = await library.run("reels.export", { format: "otio", id });
    expect(path.basename(first)).toBe("Film.otio");
    expect(path.basename(second)).toBe("Film 2.otio");
    expect(path.dirname(first)).toBe(path.join(library.root, "library", "exports"));
    expect(await readFile(first, "utf8")).toContain("film.mp4");
    const json = await library.run("reels.export", { format: "json", id });
    expect(JSON.parse(await readFile(json, "utf8"))).toMatchObject({ name: "Film" });
    await expect(
      library.run("reels.export", {
        format: "csv",
        id: await library.run("reels.create", { name: "Empty" }),
      }),
    ).rejects.toThrow("empty");
  });

  it("renders an MP4 with the shots one after another, and never over an older one", async () => {
    const id = await makeReel();
    const [film] = await itemsOf(id);
    if (!film?.momentId) {
      throw new Error("The reel has no items");
    }
    await library.run("reels.add", { id, momentId: film.momentId });
    const items = await itemsOf(id);
    const [first, second] = [
      await library.run("reels.render", { id }),
      await library.run("reels.render", { id }),
    ];
    expect(path.dirname(first)).toBe(path.join(library.root, "library", "exports"));
    expect(second).not.toBe(first);

    const video = await identifyFile(first, "video");
    // A shot, a photo of five seconds, and the shot again.
    const length = items.reduce(
      (sum, item) => sum + (item.kind === "photo" ? 5000 : item.end - item.start),
      0,
    );
    expect(video).toMatchObject({ hasSound: true, height: 1080, width: 1920 });
    expect(Math.abs((video.duration ?? 0) - length)).toBeLessThan(100);
  });
});
