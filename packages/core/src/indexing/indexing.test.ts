import { createHash } from "node:crypto";
import {
  copyFile,
  cp,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rename,
  rm,
  stat,
  unlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { SourceId } from "@packages/db/sources/source-id";
import { addSonyMetadata, makeClip, makePhoto } from "@packages/media/test-media";
import { createTestLibrary, type TestLibrary } from "../test-library";

/** Windows writes it as `Path`. */
const PATH_NAME = Object.keys(process.env).find((name) => name.toUpperCase() === "PATH") ?? "PATH";

let library: TestLibrary;

const inFootage = (name: string): string => path.join(library.footage, name);

const addFootage = async (folder = library.footage): Promise<SourceId> => {
  const { id } = await library.run("sources.add", { path: folder });
  await library.settle();
  return id;
};

const listFiles = async (sourceId: SourceId, folder = "") =>
  (await library.run("files.list", { folder, page: 0, sourceId })).files;

const idOf = async (sourceId: SourceId, name: string, folder = "") =>
  (await listFiles(sourceId, folder)).find((file) => file.name === name)?.id;

const scanAgain = async (id: SourceId): Promise<void> => {
  await library.run("sources.scan", { id });
  await library.settle();
};

const status = () => library.run("indexing.status", {});

/** Every file below a folder with its content and date. */
const describeFolder = async (folder: string): Promise<string[]> => {
  const names = await readdir(folder, { recursive: true });
  const lines = names.toSorted().map(async (name) => {
    const file = path.join(folder, name);
    const { mtimeMs, size } = await stat(file);
    const content = (await stat(file)).isFile() ? await readFile(file) : "";
    return `${name} ${size} ${mtimeMs} ${createHash("sha256").update(content).digest("hex")}`;
  });
  return Promise.all(lines);
};

/** Made once, because making clips takes longer than the tests. */
let madeFootage: string;

beforeAll(async () => {
  madeFootage = await mkdtemp(path.join(tmpdir(), "shotjay-footage-"));
  await mkdir(path.join(madeFootage, "drone"));
  await makeClip(path.join(madeFootage, "a.mp4"), 10);
  await makeClip(path.join(madeFootage, "drone/b.mp4"), 20);
  await makePhoto(path.join(madeFootage, "c.jpg"), 30);
  await writeFile(path.join(madeFootage, "notes.txt"), "not footage");
}, 30_000);

afterAll(async () => {
  await rm(madeFootage, { recursive: true });
});

beforeEach(async () => {
  library = await createTestLibrary();
  await cp(madeFootage, library.footage, { recursive: true });
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await library.dispose();
});

describe("indexing", () => {
  it("identifies every file and changes nothing in the folder", async () => {
    const before = await describeFolder(library.footage);
    const id = await addFootage();
    expect(await status()).toMatchObject({ done: 3, failed: 0, waiting: 0 });
    const [source] = await library.run("sources.list", {});
    expect(source).toMatchObject({ id, isOffline: false, skippedFiles: 1 });
    expect(source?.folders).toMatchObject([
      { clipsWithoutProfile: 1, folder: "", photos: 1, videos: 1 },
      { clipsWithoutProfile: 1, folder: "drone", photos: 0, videos: 1 },
    ]);
    await library.run("folders.samples", { clip: 0, folder: "drone", sourceId: id });
    expect(await describeFolder(library.footage)).toEqual(before);
  });

  it("reports a broken file, goes on, and reads it again after it was repaired", async () => {
    await writeFile(inFootage("broken.mp4"), "this is not a video");
    const id = await addFootage();
    expect(await status()).toMatchObject({ done: 3, failed: 1 });
    const [failure] = await library.run("indexing.failures", {});
    expect(failure).toMatchObject({ name: "broken.mp4" });
    expect(failure?.error).toContain("Invalid data");

    await makeClip(inFootage("broken.mp4"), 40);
    await scanAgain(id);
    expect(await status()).toMatchObject({ done: 4, failed: 0 });
  });

  it("tries a failed file again when the user asks for it", async () => {
    await writeFile(inFootage("broken.mp4"), "this is not a video");
    await addFootage();
    await makeClip(inFootage("broken.mp4"), 40);
    await library.run("indexing.retry", {});
    await library.settle();
    expect(await status()).toMatchObject({ done: 4, failed: 0 });
  });
});

describe("files that move or change", () => {
  it("keeps the id and the choice of the user when a file is renamed or moved", async () => {
    const id = await addFootage();
    const clip = await idOf(id, "a.mp4");
    if (!clip) {
      throw new Error("a.mp4 was not found");
    }
    await library.run("files.setColor", { id: clip, profile: "dji-flat" });

    await rename(inFootage("a.mp4"), inFootage("drone/renamed.mp4"));
    await scanAgain(id);
    const moved = await listFiles(id, "drone");
    expect(moved).toHaveLength(2);
    expect(moved[1]).toMatchObject({ id: clip, isMissing: false, profile: "dji-flat" });
    expect((await listFiles(id)).map(({ name }) => name)).toEqual(["c.jpg"]);
  });

  it("keeps the id when a file moves to another added folder", async () => {
    const id = await addFootage();
    const clip = await idOf(id, "a.mp4");
    const other = path.join(library.root, "other");
    await mkdir(other);
    await rename(inFootage("a.mp4"), path.join(other, "a.mp4"));
    const otherId = await addFootage(other);
    expect(await idOf(otherId, "a.mp4")).toBe(clip);
    expect(await idOf(id, "a.mp4")).toBeUndefined();
  });

  it("treats a copy as a file of its own", async () => {
    const id = await addFootage();
    const clip = await idOf(id, "a.mp4");
    await copyFile(inFootage("a.mp4"), inFootage("copy.mp4"));
    await scanAgain(id);
    expect(await idOf(id, "a.mp4")).toBe(clip);
    expect(await idOf(id, "copy.mp4")).not.toBe(clip);
    expect(await status()).toMatchObject({ done: 4 });
  });

  it("reads a changed file again under the same id", async () => {
    const id = await addFootage();
    const clip = await idOf(id, "a.mp4");
    await addSonyMetadata(inFootage("a.mp4"), "s-log3-cine");
    await scanAgain(id);
    const [changed] = await listFiles(id);
    expect(changed).toMatchObject({ camera: "Sony ILCE-7M4", id: clip, profile: "s-log3" });
  });

  it("marks a deleted file as missing and never removes it", async () => {
    const id = await addFootage();
    await unlink(inFootage("a.mp4"));
    await scanAgain(id);
    expect((await listFiles(id))[0]).toMatchObject({ isMissing: true, name: "a.mp4" });
  });

  it("only marks a folder as offline when its drive is gone", async () => {
    const id = await addFootage();
    const away = path.join(library.root, "away");
    await rename(library.footage, away);
    await scanAgain(id);
    const [offline] = await library.run("sources.list", {});
    expect(offline).toMatchObject({ isOffline: true });
    expect((await listFiles(id)).every(({ isMissing }) => !isMissing)).toBe(true);

    await rename(away, library.footage);
    await scanAgain(id);
    const [online] = await library.run("sources.list", {});
    expect(online).toMatchObject({ isOffline: false });
    expect(await status()).toMatchObject({ done: 3, waiting: 0 });
  });
});

describe("stops and crashes", () => {
  it("loses nothing when the indexer ends in the middle of its work", async () => {
    let isFirst = true;
    library.control.endsOn = ({ name }) => {
      const ends = name === "identify" && isFirst;
      isFirst = isFirst && !ends;
      return ends;
    };
    await addFootage();
    expect(library.control.starts).toBe(2);
    expect(await status()).toMatchObject({ done: 3, failed: 0 });
  });

  it("gives up only on the file that ends the indexer every time", async () => {
    library.control.endsOn = ({ input }) => JSON.stringify(input).includes("a.mp4");
    await addFootage();
    expect(await status()).toMatchObject({ done: 2, failed: 1, problem: "" });
    const [failure] = await library.run("indexing.failures", {});
    expect(failure).toMatchObject({
      error: "The indexer stopped while it was reading this file",
      name: "a.mp4",
    });
  });

  it("stops with one message when the indexer cannot run at all", async () => {
    library.control.endsOn = () => true;
    await addFootage();
    expect((await status()).problem).toContain("The indexer keeps stopping");
    library.control.endsOn = () => false;
    await library.run("indexing.continue", {});
    await library.settle();
    expect(await status()).toMatchObject({ done: 3, problem: "" });
  });

  it("says that ffmpeg is missing instead of failing every file", async () => {
    vi.stubEnv(PATH_NAME, "");
    await addFootage();
    const blocked = await status();
    expect(blocked.problem).toContain("Install ffmpeg");
    expect(blocked.failed).toBe(0);

    vi.unstubAllEnvs();
    await library.run("indexing.continue", {});
    await library.settle();
    expect(await status()).toMatchObject({ done: 3, failed: 0, problem: "" });
  });

  it("stays paused after a restart and then continues where it was", async () => {
    await library.run("indexing.pause", {});
    await addFootage();
    library.reopen();
    await library.settle();
    expect(await status()).toMatchObject({ done: 0, isPaused: true, waiting: 3 });
    await library.run("indexing.continue", {});
    await library.settle();
    expect(await status()).toMatchObject({ done: 3, isPaused: false, waiting: 0 });
  });

  it("finishes after the app was closed in the middle", async () => {
    await library.run("sources.add", { path: library.footage });
    library.reopen();
    await library.settle();
    expect(await status()).toMatchObject({ done: 3, failed: 0, waiting: 0 });
  });
});
