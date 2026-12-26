import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runTool } from "../run-tool";
import { addExif, makeColor } from "../test-media";
import { shotInputSchema } from "./render-schema";
import { renderShot } from "./render-video";

let folder: string;

beforeAll(async () => {
  folder = await mkdtemp(path.join(tmpdir(), "render-"));
  await mkdir(path.join(folder, "cache"));
});

afterAll(async () => {
  await rm(folder, { force: true, recursive: true });
});

/** Red, green and blue of one pixel of the first frame. */
const pixel = async (file: string, x: number, y: number): Promise<number[]> => [
  ...(
    await runTool("ffmpeg", [
      ...["-v", "error", "-i", file, "-frames:v", "1", "-vf", `crop=2:2:${x}:${y},format=rgb24`],
      ...["-f", "rawvideo", "-"],
    ])
  ).subarray(0, 3),
];

const render = async (file: string, kind: "photo" | "video", rate = "25/1"): Promise<string> => {
  const target = path.join(folder, `${path.basename(file)}.mov`);
  const cache = path.join(folder, "cache");
  const shot = { cache, file, frames: 5, hasSound: false, kind, rate, start: 0, target };
  await renderShot(shotInputSchema.parse({ ...shot, profile: "normal" }));
  return target;
};

/** Upright in the middle, with black on both sides. */
const expectUpright = async (video: string): Promise<void> => {
  const [red = 0, green = 0] = await pixel(video, 960, 100);
  expect(red).toBeGreaterThan(200);
  expect(green).toBeLessThan(60);
  expect(Math.max(...(await pixel(video, 200, 540)))).toBeLessThan(30);
};

describe("renderShot", () => {
  it("stands up a photo that the camera only marked as turned", async () => {
    const photo = path.join(folder, "turned.jpg");
    await makeColor(photo, "red");
    const about = { maker: "a", model: "b", offset: "+00:00", takenAt: "2024:05:01 10:00:00" };
    await addExif(photo, { ...about, orientation: 6 });
    await expectUpright(await render(photo, "photo"));
  });

  it("stands up a video that the phone only marked as turned", async () => {
    const flat = path.join(folder, "flat.mp4");
    const turned = path.join(folder, "turned.mp4");
    const source = "color=red:size=320x180:rate=25:duration=1";
    await runTool("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", source, flat]);
    await runTool("ffmpeg", [
      "-v",
      "error",
      "-display_rotation",
      "90",
      "-i",
      flat,
      "-c",
      "copy",
      turned,
    ]);
    await expectUpright(await render(turned, "video"));
  });

  it("keeps the picture of a photo in a video with few frames a second", async () => {
    const photo = path.join(folder, "slow.jpg");
    await makeColor(photo, "red");
    const [red = 0] = await pixel(await render(photo, "photo", "10/1"), 960, 540);
    expect(red).toBeGreaterThan(200);
  });
});
