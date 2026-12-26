import {
  copyFile,
  cp,
  mkdir,
  mkdtemp,
  readdir,
  rename,
  rm,
  unlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { SourceId } from "@packages/db/sources/source-id";
import { makeClip, makeFilm, makePhoto, makeSmallVersion } from "@packages/media/test-media";
import { createTestLibrary, type TestLibrary } from "../test-library";

/** Each test runs ffmpeg many times. */
vi.setConfig({ testTimeout: 30_000 });

let library: TestLibrary;
let madeFootage: string;

beforeAll(async () => {
  madeFootage = await mkdtemp(path.join(tmpdir(), "shotjay-moments-"));
  await mkdir(path.join(madeFootage, "SUB"));
  await makeFilm(path.join(madeFootage, "C0001.MP4"));
  await makeSmallVersion(
    path.join(madeFootage, "C0001.MP4"),
    path.join(madeFootage, "SUB/C0001S03.MP4"),
  );
  await makePhoto(path.join(madeFootage, "photo.jpg"));
  await copyFile(path.join(madeFootage, "photo.jpg"), path.join(madeFootage, "same.jpg"));
}, 30_000);

afterAll(async () => {
  await rm(madeFootage, { recursive: true });
});

beforeEach(async () => {
  library = await createTestLibrary();
  await cp(madeFootage, library.footage, { recursive: true });
});

afterEach(async () => {
  await library.dispose();
});

const inFootage = (name: string): string => path.join(library.footage, name);

const addFootage = async (): Promise<SourceId> => {
  const { id } = await library.run("sources.add", { path: library.footage });
  await library.settle();
  return id;
};

const start = async (): Promise<SourceId> => {
  const id = await addFootage();
  await library.run("sources.start", { id });
  await library.settle();
  return id;
};

const readAll = async () =>
  library.run("moments.read", { ids: await library.run("moments.find", {}) });

const namesOf = async (): Promise<string[]> =>
  [...new Set((await readAll()).map(({ name }) => name))].toSorted();

const listPictures = async (): Promise<string[]> =>
  (await readdir(path.join(library.root, "library/thumbs"), { recursive: true }))
    .filter((name) => name.endsWith(".jpg"))
    .map((name) => name.replaceAll("\\", "/"))
    .toSorted();

/** The pictures that the moments in the database point to. */
const expectedPictures = async (): Promise<string[]> =>
  (await readAll())
    .flatMap(({ fileId, pictureSet, pictures }) =>
      pictures.map((at) => `${fileId}/${pictureSet}/${at}.jpg`),
    )
    .toSorted();

/** Old pictures are removed in the background. */
const expectOnlyUsedPictures = async (): Promise<void> => {
  const expected = await expectedPictures();
  await expect.poll(listPictures).toEqual(expected);
};

describe("moments", () => {
  it("waits for the user, and then finds the moments of each file once", async () => {
    const id = await addFootage();
    expect(await library.run("moments.find", {})).toEqual([]);
    await library.run("sources.start", { id });
    await library.settle();
    expect(await library.run("indexing.status", {})).toMatchObject({ failed: 0, waiting: 0 });
    expect(await namesOf()).toEqual(["C0001.MP4", "photo.jpg"]);
    expect(await library.run("moments.count", {})).toEqual({ measured: 4, total: 4, undated: 0 });
    expect(await library.run("moments.count", { kind: "video", sourceId: id })).toMatchObject({
      total: 3,
    });
    expect(await library.run("moments.count", { folder: "SUB" })).toMatchObject({ total: 0 });
    await expectOnlyUsedPictures();
  });

  it("puts the best moments first when asked", async () => {
    await start();
    const ids = await library.run("moments.find", { order: "best" });
    const moments = await library.run("moments.read", { ids });
    const qualities = ids.map((id) => moments.find((moment) => moment.id === id)?.quality ?? -1);
    expect(qualities).toEqual(qualities.toSorted((one, other) => other - one));
  });

  it("looks through files that come later by itself", async () => {
    const id = await start();
    await makeClip(inFootage("new.mp4"));
    await library.run("sources.scan", { id });
    await library.settle();
    expect(await namesOf()).toContain("new.mp4");
  });

  it("makes new pictures when the color of a clip changes, and removes the old ones", async () => {
    await start();
    const before = await readAll();
    const clip = before.find(({ name }) => name === "C0001.MP4");
    await library.run("files.setColor", { id: clip?.fileId ?? "", profile: "s-log3" });
    await library.settle();
    const after = (await readAll()).filter(({ name }) => name === "C0001.MP4");
    expect(
      after.every(({ pictureSet, quality }) => pictureSet !== clip?.pictureSet && quality),
    ).toBe(true);
    await expectOnlyUsedPictures();

    await library.run("files.setColor", { id: clip?.fileId ?? "", profile: "s-log3" });
    expect(await library.run("indexing.status", {})).toMatchObject({ running: 0, waiting: 0 });
  });

  it("reads the large file when the small version is damaged", async () => {
    await addFootage();
    const [source] = await library.run("sources.list", {});
    await writeFile(inFootage("SUB/C0001S03.MP4"), "damaged");
    await library.run("sources.start", { id: source?.id ?? "" });
    await library.settle();
    expect(await library.run("moments.count", { kind: "video" })).toMatchObject({ measured: 3 });
  });

  it("reports a file that cannot be split and goes on", async () => {
    const id = await addFootage();
    await library.run("indexing.pause", {});
    await library.run("sources.start", { id });
    await writeFile(inFootage("photo.jpg"), "damaged");
    await writeFile(inFootage("same.jpg"), "damaged");
    await library.run("indexing.continue", {});
    await library.settle();
    const failures = await library.run("indexing.failures", {});
    expect(failures).toMatchObject([{ name: "photo.jpg", step: "split" }]);
    expect(await namesOf()).toEqual(["C0001.MP4"]);
  });

  it("gives the moments of a removed folder to the copy in another one", async () => {
    const id = await start();
    const other = path.join(library.root, "other");
    await mkdir(other);
    await copyFile(inFootage("photo.jpg"), path.join(other, "copy.jpg"));
    const second = await library.run("sources.add", { path: other });
    await library.settle();
    await library.run("sources.start", { id: second.id });
    await library.settle();
    expect(await namesOf()).toEqual(["C0001.MP4", "photo.jpg"]);

    await library.run("sources.remove", { id });
    await library.settle();
    expect(await namesOf()).toEqual(["copy.jpg"]);
    await expectOnlyUsedPictures();
  });

  it("keeps the moments of a moved file, and drops them when the content changes", async () => {
    const id = await start();
    const before = (await library.run("moments.find", { kind: "video" })).toSorted();
    await rename(inFootage("C0001.MP4"), inFootage("renamed.mp4"));
    await unlink(inFootage("SUB/C0001S03.MP4"));
    await library.run("sources.scan", { id });
    await library.settle();
    expect((await library.run("moments.find", { kind: "video" })).toSorted()).toEqual(before);

    await makeClip(inFootage("renamed.mp4"));
    await library.run("sources.scan", { id });
    await library.settle();
    expect(await library.run("moments.count", { kind: "video" })).toEqual({
      measured: 1,
      total: 1,
      undated: 0,
    });
    await expectOnlyUsedPictures();
  });

  it("finishes after the app was closed in the middle", async () => {
    const id = await addFootage();
    await library.run("sources.start", { id });
    library.reopen();
    await library.settle();
    expect(await library.run("moments.count", {})).toEqual({ measured: 4, total: 4, undated: 0 });
    await expectOnlyUsedPictures();
  });
});

describe("moments.preview", () => {
  it("makes a file for a video and for a photo, and only once", async () => {
    await start();
    const moments = await readAll();
    const previews = path.join(library.root, "library/cache/previews");
    for (const { id, kind } of moments) {
      const name = await library.run("moments.preview", { id });
      expect(name).toBe(`${id}.${kind === "video" ? "mp4" : "jpg"}`);
    }
    expect(await readdir(previews)).toHaveLength(moments.length);
    library.control.endsOn = () => true;
    await library.run("moments.preview", { id: moments[0]?.id ?? "" });
  });
});
