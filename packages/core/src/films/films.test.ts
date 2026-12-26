import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FilmId } from "@packages/db/films/film-schema";
import { listShots } from "@packages/film/plan-schema";
import { identifyFile } from "@packages/media/identify/identify-file";
import { runTool } from "@packages/media/run-tool";
import { makeFilm } from "@packages/media/test-media";
import { servicesSchema } from "@packages/services/service-schema";
import type { CommandInput } from "../commands";
import { JOIN_FILM } from "../indexing/tasks";
import { createTestLibrary, type TestLibrary } from "../test-library";
import { getFilm } from "./film-parts";

/** A CI machine needs more than a minute to make a film. */
const SLOW = 180_000;
const SECONDS = 10;
const CLIPS = 4;
const SERVICE_ID = "00000000-0000-4000-8000-000000000001";

let library: TestLibrary;
let desk: string;

/** A director that gives the answers of a file, one after another, and keeps the questions. */
const DIRECTOR = `
import { readFileSync, writeFileSync } from "node:fs";
const folder = process.argv[2];
const answers = JSON.parse(readFileSync(folder + "/answers.json", "utf8"));
writeFileSync(folder + "/question-" + answers.length + ".txt", readFileSync(0, "utf8"));
console.log(JSON.stringify(answers.shift()));
writeFileSync(folder + "/answers.json", JSON.stringify(answers));
`;

const openWith = async (hasDirector: boolean): Promise<void> => {
  const services = servicesSchema.parse({
    director: hasDirector ? { serviceId: SERVICE_ID } : null,
    services: [
      {
        command: `node "${path.join(desk, "director.mjs")}" "${desk}"`,
        id: SERVICE_ID,
        kind: "command",
        name: "Test",
      },
    ],
  });
  library = await createTestLibrary({ services });
  await Promise.all(
    Array.from({ length: CLIPS }, (_, index) =>
      makeFilm(path.join(library.footage, `film-${index}.mp4`), index * 80),
    ),
  );
  const { id } = await library.run("sources.add", { path: library.footage });
  await library.settle();
  await library.run("sources.start", { id });
  await library.settle();
};

beforeEach(async () => {
  desk = await mkdtemp(path.join(tmpdir(), "shotjay-director-"));
  await writeFile(path.join(desk, "director.mjs"), DIRECTOR);
});

afterEach(async () => {
  await library.dispose();
  await rm(desk, { force: true, maxRetries: 10, recursive: true, retryDelay: 100 });
});

const answerWith = (...answers: unknown[]): Promise<void> =>
  writeFile(path.join(desk, "answers.json"), JSON.stringify(answers));

const create = (change: Partial<CommandInput<"films.create">> = {}): Promise<FilmId> =>
  library.run("films.create", { genre: "romance", name: "Test", seconds: SECONDS, ...change });

const addSong = async () => {
  const file = path.join(library.root, "My song.wav");
  const clicks = "aevalsrc='sin(2*PI*220*t)*exp(-12*mod(t,0.5))':duration=30";
  await runTool("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", clicks, file]);
  return library.run("songs.add-file", { file });
};

const waitFor = async (id: FilmId) => {
  for (;;) {
    const film = await library.run("films.read", { id });
    if (film.state !== "working") {
      return film;
    }
    await new Promise((resolve) => {
      setTimeout(resolve, 50);
    });
  }
};

const direct = async (id: FilmId, request = "") => {
  await library.run("films.direct", { id, request });
  return waitFor(id);
};

/** Shots of 2.5 seconds, each from another file. */
const planOf = async (id: FilmId) => {
  await library.run("films.shortlist", { id });
  const { candidates } = getFilm(library.context(), id);
  const files = [...new Map(candidates.map((one) => [one.fileId, one])).values()];
  return {
    acts: [
      {
        name: "one",
        shots: files.map((one, index) => ({
          frame: "full" as const,
          id: `s${index + 1}`,
          moment: one.id,
          seconds: SECONDS / CLIPS,
        })),
      },
    ],
    title: "Test",
  };
};

describe("films", () => {
  it("are made without any model, with a song of the user", { timeout: SLOW }, async () => {
    await openWith(false);
    const songId = await addSong();
    expect(await library.run("songs.list", {})).toMatchObject([
      { duration: 30_000, origin: "file", title: "My song" },
    ]);

    const id = await create({ songs: [songId] });
    const film = await direct(id);
    expect(film).toMatchObject({ cost: 0, draft: 1, problem: "", state: "ready", version: 1 });
    expect(film.plan?.acts[0]?.music?.song).toBe("S1");
    const draft = path.join(library.root, "library", "cache", "films", `${id}.mp4`);
    const { duration, hasSound, height } = await identifyFile(draft, "video");
    expect({ hasSound, height }).toEqual({ hasSound: true, height: 540 });
    expect(Math.abs((duration ?? 0) / 1000 - SECONDS)).toBeLessThan(1.3);
    expect(await library.run("films.sheet", { id })).toHaveLength(1);

    await library.run("films.finish", { forPhone: false, id });
    const { exports } = await waitFor(id);
    expect(exports.map((one) => path.basename(one))).toEqual(["Test.mp4", "Test without text.mp4"]);
    expect(await identifyFile(exports[0] ?? "", "video")).toMatchObject({ height: 1080 });

    await expect(library.run("songs.delete", { id: songId })).rejects.toThrow("uses this song");
    await library.run("films.delete", { id });
    await expect(stat(draft)).rejects.toThrow();
    expect((await stat(exports[0] ?? "")).size).toBeGreaterThan(0);
  });

  it("let a model repair its plan and check its draft", { timeout: SLOW }, async () => {
    await openWith(true);
    const id = await create({ wish: "Fast and loud" });
    const plan = await planOf(id);
    const [act] = plan.acts;
    const wrong = {
      ...plan,
      acts: [{ ...act, shots: act?.shots.map((shot) => ({ ...shot, moment: "c999" })) }],
    };
    await answerWith(wrong, plan);
    const film = await direct(id);
    expect(film).toMatchObject({ draft: 1, notes: [], problem: "", state: "ready" });
    expect(film.plan?.acts[0]?.shots).toHaveLength(CLIPS);
    expect(await readFile(path.join(desk, "question-2.txt"), "utf8")).toContain("Fast and loud");
    expect(await readFile(path.join(desk, "question-1.txt"), "utf8")).toContain(
      "There is no moment c999",
    );

    await answerWith({ shots: [{ id: "s2", look: "noir" }] });
    const changed = await direct(id, "The second shot in black and white");
    expect(changed.plan?.acts[0]?.shots.map(({ look }) => look)).toEqual([
      "natural",
      "noir",
      "natural",
      "natural",
    ]);
    expect(changed).toMatchObject({ draft: 2, version: 2 });
  });

  it("are made without the model when it writes no plan", { timeout: SLOW }, async () => {
    await openWith(true);
    await answerWith("No idea", "Sorry", "I cannot");
    const film = await direct(await create());
    expect(film).toMatchObject({ draft: 1, state: "ready" });
    expect(film.notes[0]).toContain("Try a stronger model");
  });

  it("keep everything else when one thing changes", async () => {
    await openWith(false);
    const id = await create({ folders: ["day"], usesYouTube: true, wish: "Fast and loud" });
    await library.run("films.save", { id, seconds: 20 });
    expect(await library.run("films.read", { id })).toMatchObject({
      folders: ["day"],
      seconds: 20,
      usesYouTube: true,
      wish: "Fast and loud",
    });
  });

  it("draw a plan as it was written, whatever is chosen later", { timeout: SLOW }, async () => {
    await openWith(false);
    const songId = await addSong();
    const id = await create({ songs: [songId] });
    const { acts, title } = await planOf(id);
    const music = { from: 0, song: "S1" };
    const plan = { acts: acts.map((act) => ({ ...act, music })), title };
    expect(await library.run("films.save-plan", { id, plan })).toMatchObject({ problems: [] });
    const { starts } = await library.run("films.read", { id });

    await library.run("films.save", { folders: ["elsewhere"], id, songs: [] });
    expect(await library.run("films.read", { id })).toMatchObject({
      moments: 0,
      songs: [],
      starts,
    });
    await expect(library.run("songs.delete", { id: songId })).rejects.toThrow("uses this song");
    await library.run("films.draft", { id });
    expect(await waitFor(id)).toMatchObject({ draft: 1, problem: "", state: "ready" });
    expect(await library.run("films.save-plan", { id, plan })).toMatchObject({ version: null });
  });

  it("keep a shot that the user locked", { timeout: SLOW }, async () => {
    await openWith(false);
    const id = await create();
    const plan = await planOf(id);
    expect(await library.run("films.save-plan", { id, plan })).toEqual({
      problems: [],
      version: 1,
    });
    await library.run("films.edit-shots", { id, shots: [{ id: "s1", isLocked: true }] });

    const change = { id, shots: [{ id: "s1", look: "noir" }] };
    expect(await library.run("films.change-shots", change)).toMatchObject({
      problems: [{ shot: "s1" }],
      version: null,
    });
    await library.run("films.edit-shots", change);
    const { plan: saved } = await library.run("films.read", { id });
    expect(saved && listShots(saved)[0]).toMatchObject({ isLocked: true, look: "noir" });

    await library.run("films.restore-plan", { id, version: 1 });
    const { plan: old, version } = await library.run("films.read", { id });
    expect(version).toBe(4);
    expect(old && listShots(old)[0]).toMatchObject({ isLocked: false, look: "natural" });
  });

  it("stop when the user says so, and when the app was closed", { timeout: SLOW }, async () => {
    await openWith(false);
    const id = await create();
    const plan = await planOf(id);
    await library.run("films.save-plan", { id, plan });
    await library.run("films.draft", { id });
    await expect(library.run("films.draft", { id })).rejects.toThrow("still working");
    await expect(library.run("films.delete", { id })).rejects.toThrow("still working");
    await library.run("films.stop", { id });
    expect(await waitFor(id)).toMatchObject({ draft: null, problem: "Stopped", state: "failed" });

    library.control.holds = async ({ name }) => {
      if (name === JOIN_FILM.name) {
        await library.run("films.stop", { id });
      }
    };
    await library.run("films.finish", { forPhone: false, id, withoutText: false });
    expect(await waitFor(id)).toMatchObject({ exports: [], problem: "Stopped", state: "failed" });

    await library.run("films.draft", { id });
    library.reopen();
    expect(await library.run("films.read", { id })).toMatchObject({ state: "failed" });
  });
});
