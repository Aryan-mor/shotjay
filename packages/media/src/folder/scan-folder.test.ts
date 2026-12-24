import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { scanFolder } from "./scan-folder";

let root: string;

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "shotjay-scan-"));
});

afterEach(async () => {
  await rm(root, { recursive: true });
});

describe("scanFolder", () => {
  it("finds videos and photos in all folders and counts the rest", async () => {
    await mkdir(path.join(root, "day 1/drone"), { recursive: true });
    await mkdir(path.join(root, ".hidden"));
    for (const name of [
      "a.JPG",
      "notes.txt",
      "._a.JPG",
      "day 1/clip.MP4",
      "day 1/drone/فیلم.mov",
      ".hidden/clip.mp4",
    ]) {
      await writeFile(path.join(root, name), "x");
    }
    const { files, skippedFiles, unreadableFolders } = await scanFolder(root);
    expect(files.map(({ folder, kind, name }) => [folder, name, kind])).toEqual([
      ["", "a.JPG", "photo"],
      ["day 1", "clip.MP4", "video"],
      ["day 1/drone", "فیلم.mov", "video"],
    ]);
    expect(skippedFiles).toBe(1);
    expect(unreadableFolders).toEqual([]);
  });

  it("fails when the folder itself is gone", async () => {
    await expect(scanFolder(path.join(root, "gone"))).rejects.toThrow("ENOENT");
  });
});
