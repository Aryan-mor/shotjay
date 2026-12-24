import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { millisecondsSchema } from "@packages/db/files/file-schema";
import { momentIdSchema } from "@packages/db/moments/moment-schema";
import { probeFile } from "../identify/probe";
import { measureVideo } from "../measure/measure-video";
import { WORK_FOLDER } from "../picture/work-folder";
import { makePreview } from "../preview/make-preview";
import { makeFilm, makePhoto } from "../test-media";
import { splitPhoto } from "./split-photo";
import { splitVideo } from "./split-video";

let root: string;
let film: string;
let cache: string;

/** A name with characters that ffmpeg would treat in a special way. */
beforeAll(async () => {
  root = await mkdtemp(path.join(tmpdir(), "shotjay 100% ü-"));
  cache = path.join(root, "cache");
  film = path.join(root, "a film, with [everything].mp4");
  await makeFilm(film);
});

afterAll(async () => {
  await rm(root, { recursive: true });
});

const filmClip = () => ({
  duration: millisecondsSchema.parse(9000),
  file: film,
  height: 360,
  profile: "s-log3" as const,
  width: 640,
});

describe("splitVideo", () => {
  it("finds the cuts, saves pictures and leaves no other files", async () => {
    const pictures = path.join(root, "pictures");
    const { moments, pictureSet } = await splitVideo(filmClip(), { cache, pictures });
    const starts = moments.map(({ start }) => start);
    expect(starts).toHaveLength(3);
    expect(Math.abs((starts[1] ?? 0) - 3000)).toBeLessThan(500);
    expect(Math.abs((starts[2] ?? 0) - 6000)).toBeLessThan(500);
    const names = moments.flatMap((moment) => moment.pictures.map((at) => `${at}.jpg`));
    expect((await readdir(path.join(pictures, pictureSet))).toSorted()).toEqual(names.toSorted());
    expect(await readdir(path.join(cache, WORK_FOLDER))).toEqual([]);
  });

  it("explains a file without pictures", async () => {
    const file = path.join(root, "missing.mp4");
    const pictures = path.join(root, "none");
    await expect(splitVideo({ ...filmClip(), file }, { cache, pictures })).rejects.toThrow(
      "could not be read",
    );
  });
});

describe("splitPhoto", () => {
  it("makes one moment with a score", async () => {
    const file = path.join(root, "photo.jpg");
    await makePhoto(file);
    const pictures = path.join(root, "photo");
    const split = await splitPhoto({ file, height: 180, width: 320 }, { cache, pictures });
    expect(split.moments).toMatchObject([{ end: 0, pictures: [0], start: 0 }]);
    expect(split.moments[0]?.scores?.quality).toBeGreaterThan(0.1);
    expect(await readdir(path.join(pictures, split.pictureSet))).toEqual(["0.jpg"]);
  });
});

describe("measureVideo", () => {
  it("finds the sharp part of a take and hears the sound", async () => {
    const id = momentIdSchema.parse("6f1f3f4e-7f8a-4c1b-9a57-0c8f5d1c2b3a");
    const [start, end] = [millisecondsSchema.parse(3000), millisecondsSchema.parse(6000)];
    const [measured] = await measureVideo({
      ...filmClip(),
      cache,
      hasSound: true,
      moments: [{ end, id, start }],
      profile: "normal",
    });
    expect(measured?.id).toBe(id);
    expect(measured?.scores.bestStart).toBe(3000);
    expect(measured?.scores.bestEnd).toBeLessThan(5500);
    expect(measured?.scores.loudness).toBeGreaterThan(-40);
  });
});

describe("makePreview", () => {
  it("makes a clip that browsers can play", async () => {
    const target = path.join(root, "preview.mp4");
    await makePreview({
      ...filmClip(),
      cache,
      end: millisecondsSchema.parse(5000),
      hasSound: true,
      kind: "video",
      start: millisecondsSchema.parse(3000),
      target,
    });
    const output = JSON.stringify(await probeFile(target));
    expect(output).toContain("h264");
    expect(output).toContain("yuv420p");
  });
});
