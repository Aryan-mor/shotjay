import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { LOOKS, TRANSITIONS, type Look, type Transition } from "@packages/film/vocabulary";
import { runTool } from "../run-tool";
import { DISSOLVE_FRAMES, type FilmShot, type Panel } from "./film-schema";
import { renderFilmShot } from "./render-shot";

const FRAMES = 30;
const SIZE = { height: 90, width: 160 };
const BLACK = 16;

let folder: string;

beforeEach(async () => {
  folder = await mkdtemp(path.join(tmpdir(), "shotjay-shot-"));
});

afterEach(async () => {
  await rm(folder, { force: true, maxRetries: 10, recursive: true });
});

/** A gray clip. Some cameras write the full range, and some say nothing about it. */
const makeSource = async (range: "pc" | "tv" | "unknown"): Promise<string> => {
  const file = path.join(folder, `source-${range}.mp4`);
  const params = range === "unknown" ? "" : `,setparams=range=${range}`;
  await runTool("ffmpeg", [
    ...["-v", "error", "-y", "-f", "lavfi", "-i", "color=0x808080:s=640x360:r=50:d=2"],
    ...["-vf", `scale=out_range=${range === "pc" ? "full" : "limited"},format=yuv420p${params}`],
    ...["-c:v", "libx264", "-preset", "ultrafast", file],
  ]);
  return file;
};

const still = (value: number): number[] => Array.from({ length: FRAMES + 20 }, () => value);

const panelOf = (file: string): Panel => ({
  file,
  height: 360,
  kind: "video",
  path: { height: still(0.98), x: still(0.5), y: still(0.5) },
  profile: "normal",
  start: 0,
  times: still(0).map((_, frame) => frame / 25),
  width: 640,
});

const shotOf = (name: string, change: Partial<FilmShot>): FilmShot => ({
  bars: true,
  cache: folder,
  frames: FRAMES,
  look: "natural",
  panels: [],
  speed: "normal",
  target: path.join(folder, `${name}.mp4`),
  transition: "cut",
  ...SIZE,
  ...change,
});

/** The brightness of the bar and of the middle in the last frame. */
const readLast = async (file: string): Promise<{ bar: number; frames: number; middle: number }> => {
  const pictures = await runTool("ffmpeg", [
    ...["-v", "error", "-i", file, "-pix_fmt", "yuv420p", "-f", "rawvideo", "-"],
  ]);
  const { height, width } = SIZE;
  const frame = width * height * 1.5;
  const last = pictures.subarray(-frame);
  // The mean of a line, because grain changes each point.
  const at = (y: number): number =>
    last.subarray(y * width, (y + 1) * width).reduce((sum, value) => sum + value, 0) / width;
  return { bar: at(4), frames: pictures.length / frame, middle: at(height / 2) };
};

describe("renderFilmShot", () => {
  it.each(["tv", "pc", "unknown"] as const)(
    "keeps black bars and the same light with every transition, from a %s source",
    async (range) => {
      const panels = [panelOf(await makeSource(range))];
      const tailBefore = path.join(folder, "tail.mp4");
      const tail = { frames: DISSOLVE_FRAMES, target: tailBefore };
      await renderFilmShot(shotOf("cut", { panels, tail }));
      const cut = await readLast(path.join(folder, "cut.mp4"));
      expect(cut.frames).toBe(FRAMES);
      expect(Math.abs(cut.bar - BLACK)).toBeLessThanOrEqual(2);
      expect((await readLast(tailBefore)).frames).toBe(DISSOLVE_FRAMES);

      const check = async (transition: Transition): Promise<void> => {
        const shot = shotOf(transition, { panels, tailBefore, transition });
        await renderFilmShot(shot);
        const last = await readLast(shot.target);
        expect(last.frames, transition).toBe(FRAMES);
        expect(Math.abs(last.bar - BLACK), transition).toBeLessThanOrEqual(2);
        expect(Math.abs(last.middle - cut.middle), transition).toBeLessThanOrEqual(3);
      };
      await Promise.all(TRANSITIONS.map(check));
    },
  );

  it("keeps black bars and a gray middle with every look", async () => {
    const panels = [panelOf(await makeSource("tv"))];
    const check = async (look: Look): Promise<void> => {
      const shot = shotOf(look, { look, panels });
      await renderFilmShot(shot);
      const { bar, middle } = await readLast(shot.target);
      expect(Math.abs(bar - BLACK), look).toBeLessThanOrEqual(4);
      // The lines of night vision are dark.
      expect(middle, look).toBeGreaterThan(BLACK + 10);
      expect(middle, look).toBeLessThan(215);
    };
    await Promise.all(LOOKS.map(check));
  });
});
