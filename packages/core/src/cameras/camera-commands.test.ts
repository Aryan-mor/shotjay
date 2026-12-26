import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addExif, makePhoto } from "@packages/media/test-media";
import { createTestLibrary, type TestLibrary } from "../test-library";

/** Each test runs ffmpeg many times. */
vi.setConfig({ testTimeout: 30_000 });

const DAY = 24 * 60 * 60 * 1000;

let library: TestLibrary;

const addPhoto = async (name: string, model: string, takenAt: string, seed: number) => {
  const file = path.join(library.footage, name);
  await makePhoto(file, seed);
  await addExif(file, { maker: "Sony", model, offset: "+00:00", orientation: 1, takenAt });
};

beforeEach(async () => {
  library = await createTestLibrary();
  await addPhoto("right.jpg", "Right", "2024:05:01 12:00:00", 1);
  await addPhoto("late.jpg", "Behind", "2020:05:01 12:00:00", 2);
  await makePhoto(path.join(library.footage, "undated.jpg"), 3);
  const { id } = await library.run("sources.add", { path: library.footage });
  await library.settle();
  await library.run("sources.start", { id });
  await library.settle();
});

afterEach(async () => {
  await library.dispose();
});

const camera = async (name: string) => {
  const found = (await library.run("cameras.list", {})).find((one) => one.camera.includes(name));
  if (!found) {
    throw new Error(`No camera ${name}`);
  }
  return found;
};

const namesOn = async (day: string) => {
  const ids = await library.run("moments.find", { from: day, to: day });
  return (await library.run("moments.read", { ids })).map(({ name }) => name).sort();
};

/** Moves the camera that is behind to the day of the other one. */
const correct = async () => {
  const { camera: name, sourceId } = await camera("Behind");
  const difference = Date.parse("2024-05-01T12:00Z") - Date.parse("2020-05-01T12:00Z");
  await library.run("cameras.setClock", { camera: name, difference, sourceId });
  return { difference, name, sourceId };
};

describe("camera clocks", () => {
  it("lists the cameras and points at the one that is far off", async () => {
    expect(await camera("Behind")).toMatchObject({ difference: null, files: 1, isSuspect: true });
    expect((await camera("Behind")).first).toEqual(new Date("2020-05-01T12:00Z"));
    const all = await library.run("cameras.list", {});
    expect(all.find((one) => one.camera === "")).toMatchObject({ first: null, isSuspect: false });
  });

  it("moves the dates of one camera, for the filter and for what is shown", async () => {
    expect(await namesOn("2024-05-01")).toEqual(["right.jpg"]);
    await correct();
    expect(await namesOn("2024-05-01")).toEqual(["late.jpg", "right.jpg"]);
    expect(await namesOn("2020-05-01")).toEqual([]);
    const ids = await library.run("moments.find", {});
    const read = await library.run("moments.read", { ids });
    const late = read.find(({ name }) => name === "late.jpg");
    expect(late).toMatchObject({ isDateCorrected: true });
    expect(late?.capturedAt).toEqual(new Date("2024-05-01T12:00Z"));
    expect(read.find(({ name }) => name === "right.jpg")).toMatchObject({ isDateCorrected: false });
    const [source] = await library.run("sources.list", {});
    const list = await library.run("files.list", {
      folder: "",
      page: 0,
      sourceId: source?.id ?? "",
    });
    expect(list.files.find(({ name }) => name === "late.jpg")?.capturedAt).toEqual(
      new Date("2024-05-01T12:00Z"),
    );
    expect(await camera("Behind")).toMatchObject({ isSuspect: false });
  });

  it("goes back to what the camera wrote", async () => {
    const { name, sourceId } = await correct();
    await library.run("cameras.setClock", { camera: name, difference: null, sourceId });
    expect(await namesOn("2020-05-01")).toEqual(["late.jpg"]);
  });

  it("counts the files that a date leaves out because they have none", async () => {
    expect(await library.run("moments.count", {})).toMatchObject({ total: 3, undated: 0 });
    const day = new Date(Date.parse("2024-05-01T12:00Z") - DAY).toISOString().slice(0, 10);
    expect(await library.run("moments.count", { from: day })).toMatchObject({
      total: 1,
      undated: 1,
    });
    expect(await library.run("moments.count", { to: day })).toMatchObject({ total: 1 });
  });

  it("shows a file of the camera with what it wrote", async () => {
    const { camera: name, sourceId } = await camera("Behind");
    const sample = await library.run("cameras.sample", { camera: name, index: 1, sourceId });
    expect(sample).toMatchObject({ count: 1, name: "late.jpg" });
    expect(sample.shownAt).toEqual(new Date("2020-05-01T12:00Z"));
    expect(sample.picture).toBeDefined();
  });

  it("forgets the clocks of a folder that is removed", async () => {
    const { sourceId } = await correct();
    await library.run("sources.remove", { id: sourceId });
    expect(await library.run("cameras.list", {})).toEqual([]);
  });
});
