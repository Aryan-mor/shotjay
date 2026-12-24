import { copyFile, mkdtemp, open, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { addExif, addSonyMetadata, makeClip, makePhoto } from "../test-media";
import { readFingerprint } from "./fingerprint";
import { identifyFile } from "./identify-file";

let folder: string;
const inFolder = (name: string): string => path.join(folder, name);

const print = async (name: string): Promise<string> => {
  const file = await open(inFolder(name));
  try {
    return await readFingerprint(file);
  } finally {
    await file.close();
  }
};

beforeAll(async () => {
  folder = await mkdtemp(path.join(tmpdir(), "shotjay-identify-"));
});

afterAll(async () => {
  await rm(folder, { recursive: true });
});

describe("identifyFile", () => {
  it("reads size, length, frame rate and sound of a video", async () => {
    await makeClip(inFolder("plain.mp4"));
    const details = await identifyFile(inFolder("plain.mp4"), "video");
    expect(details).toMatchObject({
      camera: null,
      detectedProfile: null,
      frameRate: "30000/1001",
      hasSound: true,
      height: 180,
      width: 320,
    });
    expect(details.duration).toBeGreaterThan(900);
    expect(details.duration).toBeLessThan(1100);
  });

  it.each([
    ["s-log3-cine", "s-log3"],
    ["rec709-xvycc", "normal"],
    ["something-new", null],
  ])("reads the mark %s of a Sony camera as %s", async (gamma, detectedProfile) => {
    const file = inFolder(`${gamma}.mp4`);
    await makeClip(file);
    await addSonyMetadata(file, gamma);
    expect(await identifyFile(file, "video")).toMatchObject({
      camera: "Sony ILCE-7M4",
      capturedAt: new Date("2024-05-01T08:00:00Z"),
      detectedProfile,
    });
  });

  it.each([
    ["photo.png", "photo.png"],
    ["photo.jpg", "50% of photo%03d.jpg"],
  ])("reads the size of a photo made as %s and named %s", async (made, name) => {
    await makePhoto(inFolder(made));
    await copyFile(inFolder(made), inFolder(`copy ${name}`));
    expect(await identifyFile(inFolder(`copy ${name}`), "photo")).toMatchObject({
      duration: null,
      height: 180,
      width: 320,
    });
  });

  it("reads the camera and time of a photo and turns it the way it was held", async () => {
    const file = inFolder("held.jpg");
    await makePhoto(file);
    await addExif(file, {
      maker: "SONY",
      model: "ILCE-7RM4A",
      offset: "+03:30",
      orientation: 8,
      takenAt: "2024:05:01 13:30:00",
    });
    expect(await identifyFile(file, "photo")).toMatchObject({
      camera: "Sony ILCE-7RM4A",
      capturedAt: new Date("2024-05-01T10:00:00Z"),
      height: 320,
      width: 180,
    });
  });

  it("gives a copy the same fingerprint and a changed file another one", async () => {
    await writeFile(inFolder("a.bin"), Buffer.alloc(300_000, 1));
    await writeFile(inFolder("b.bin"), Buffer.alloc(300_000, 1));
    await writeFile(inFolder("c.bin"), Buffer.alloc(300_001, 1));
    expect(await print("b.bin")).toBe(await print("a.bin"));
    expect(await print("c.bin")).not.toBe(await print("a.bin"));
  });

  it.each([
    ["an empty video", "empty.mp4", "video", "", "This file is empty"],
    ["a damaged photo", "broken.jpg", "photo", "\u00ff\u00d8 not a photo", "damaged"],
    [
      "a damaged video",
      "broken.mp4",
      "video",
      "this is not a video",
      /damaged\. ffprobe says: Inv/,
    ],
    [
      "a text with the name of a photo",
      "text.jpg",
      "photo",
      "text",
      "no picture, or it is damaged",
    ],
  ] as const)("explains %s", async (_case, name, kind, content, problem) => {
    await writeFile(inFolder(name), content, "latin1");
    await expect(identifyFile(inFolder(name), kind)).rejects.toThrow(problem);
  });
});
