import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { requestJob } from "@packages/db/jobs/query";
import { makeClip, makeColor, makeFilm, makePhoto } from "@packages/media/test-media";
import { runForAgent } from "../agents/agent-access";
import { createTestLibrary, type TestLibrary } from "../test-library";

let library: TestLibrary;

beforeEach(async () => {
  library = await createTestLibrary({ hasFaces: true, hasSpeech: true });
});

afterEach(async () => {
  await library.dispose();
});

const FILM = "film.mp4";
const inFootage = (name: string): string => path.join(library.footage, name);

const start = async (): Promise<string> => {
  const { id } = await library.run("sources.add", { path: library.footage });
  await library.settle();
  await library.run("sources.start", { id });
  await library.settle();
  return id;
};

const readAll = async () =>
  (await library.run("moments.read", { ids: await library.run("moments.find", {}) })).toSorted(
    (one, other) => one.start - other.start,
  );

const readOnly = async () => {
  const [moment] = await readAll();
  if (!moment) {
    throw new Error("There is no moment");
  }
  return moment;
};

describe("marks", () => {
  it("outlive another color, and new content", async () => {
    await makeFilm(inFootage(FILM));
    const sourceId = await start();
    const before = await readAll();
    const last = before.at(-1);
    expect(before.length).toBeGreaterThan(1);
    const id = last?.id ?? "";
    await library.run("moments.set-favorite", { id, isFavorite: true });
    await library.run("moments.set-label", { group: "mood", id, value: "joyful" });
    await library.run("files.setColor", { id: last?.fileId ?? "", profile: "s-log3" });
    await library.settle();
    const after = await readAll();
    expect(after.at(-1)?.id).not.toBe(id);
    expect(after.map(({ isFavorite }) => isFavorite)).toEqual(
      before.map((moment) => moment === last),
    );
    expect(after.at(-1)?.labels.mood).toBe("joyful");

    await makeClip(inFootage(FILM));
    await library.run("sources.scan", { id: sourceId });
    await library.settle();
    const lost = await library.run("marks.lost", {});
    expect(lost.map(({ group }) => group).toSorted()).toEqual(["favorite", "mood"]);
    await library.run("marks.delete", { id: lost[0]?.id ?? 0 });
    expect(await library.run("marks.lost", {})).toHaveLength(1);
  });

  it("of a photo stay after a new run of the search model", async () => {
    await makeColor(inFootage("red.png"), "red");
    await start();
    const { fileId, id } = await readOnly();
    await library.run("moments.set-label", { group: "place", id, value: "outdoor" });
    await library.run("moments.set-label", { group: "time", id, value: "none" });
    for (const step of ["embed", "split"] as const) {
      requestJob(library.context().db, fileId, step);
      await library.run("indexing.continue", {});
      await library.settle();
      const { labels, labelSources } = await readOnly();
      expect(labels).toEqual({ place: "outdoor" });
      expect(labelSources).toMatchObject({ place: "user", time: "user" });
    }
  });

  it("of an agent count less than those of the user", async () => {
    await makeColor(inFootage("red.png"), "red");
    await start();
    const { id } = await readOnly();
    const suggest = (labels: object) =>
      runForAgent(
        library.context(),
        "moments.suggest-labels",
        { moments: [{ id, ...labels }] },
        { hidesPrivate: true },
      );
    await library.run("moments.set-label", { group: "mood", id, value: "calm" });
    expect(await suggest({ mood: "sad", shot: "wide" })).toMatchObject({ ok: true });
    const { labels, labelSources } = await readOnly();
    expect(labels).toMatchObject({ mood: "calm", shot: "wide" });
    expect(labelSources).toMatchObject({ mood: "user", shot: "agent" });
    expect(await suggest({ shot: "unset" })).toMatchObject({ ok: false });
    await library.run("moments.set-label", { group: "mood", id, value: "unset" });
    expect((await readOnly()).labels.mood).toBe("sad");
    const wrong = library.run("moments.set-label", { group: "mood", id, value: "wide" });
    await expect(wrong).rejects.toThrow("another group");
  });

  it("take a hidden moment out of every list and count", async () => {
    await makePhoto(inFootage("one.jpg"), 1);
    await makePhoto(inFootage("two.jpg"), 2);
    await start();
    await expect.poll(async () => (await library.run("people.list", {})).people.length).not.toBe(0);
    const [hidden, shown] = await readAll();
    const id = hidden?.id ?? "";
    const other = shown?.id ?? "";
    const isInList = async () => {
      const lists = [
        await library.run("moments.find", {}),
        (await library.run("moments.search", { text: "one two" })).found.map((one) => one.id),
        (await library.run("moments.similar", { id: other })).map((one) => one.id),
        (await library.run("moments.like-picture", { file: inFootage("one.jpg") })).map(
          (one) => one.id,
        ),
      ];
      return lists.map((ids) => ids.some((one) => one === id));
    };
    const countPeople = async () => {
      const { people } = await library.run("people.list", {});
      return people.reduce((sum, { moments }) => sum + moments, 0);
    };
    const before = await countPeople();
    expect(before).toBeGreaterThan(1);
    expect(await isInList()).toEqual([true, true, true, true]);

    const mark = await library.run("moments.set-hidden", { id, isHidden: true, isWholeFile: true });
    expect(await isInList()).toEqual([false, false, false, false]);
    expect(await library.run("moments.count", {})).toMatchObject({ total: 1 });
    expect(await countPeople()).toBeLessThan(before);
    expect(await library.run("moments.find", { onlyHidden: true })).toEqual([id]);
    expect(await library.run("moments.used-filters", {})).toMatchObject({ hasHidden: true });

    await library.run("marks.delete", { id: mark });
    expect(await isInList()).toEqual([true, true, true, true]);
    expect(await countPeople()).toBe(before);
  });
});
