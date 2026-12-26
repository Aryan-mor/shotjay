import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { makeClip, makePhoto } from "@packages/media/test-media";
import { createTestLibrary, type TestLibrary } from "../test-library";

let library: TestLibrary;

beforeEach(async () => {
  library = await createTestLibrary();
});

afterEach(async () => {
  await library.dispose();
});

const index = async (): Promise<void> => {
  const { id } = await library.run("sources.add", { path: library.footage });
  await library.settle();
  await library.run("sources.start", { id });
  await library.settle();
};

const steps = async () => (await library.run("indexing.status", {})).steps;

const addClip = (seed = 0): Promise<void> => makeClip(path.join(library.footage, "clip.mp4"), seed);

/** Indexes one clip with both models, and gives the moment with its sentence. */
const hear = async () => {
  await addClip();
  await index();
  await library.run("model.download", { model: "speech" });
  await expect.poll(async () => (await steps()).speech.done).toBe(1);
  const { found } = await library.run("moments.search", { text: "till death" });
  const momentId = found[0]?.id;
  if (!momentId) {
    throw new Error("Nothing was found");
  }
  const read = () => library.run("speech.read", { momentId });
  const [sentence] = await read();
  if (!sentence) {
    throw new Error("Nothing was said");
  }
  return { read, sentence };
};

const saysSo = async (text: string): Promise<boolean> => {
  const { found } = await library.run("moments.search", { text });
  return found.some(({ reasons }) => reasons.includes("speech"));
};

describe("speech", () => {
  it("waits for its model, and then finds a sentence", async () => {
    await addClip();
    await index();
    expect((await steps()).speech.waiting).toBe(1);

    await library.run("model.download", { model: "speech" });
    await expect.poll(async () => (await steps()).speech.done).toBe(1);

    const { found } = await library.run("moments.search", { text: "till death" });
    expect(found[0]).toMatchObject({
      reasons: ["speech", "picture"],
      said: { text: "till death do us part" },
    });
  });

  it.each([
    ["zh", "我们喜欢小狗", ["小狗", "狗", "喜欢"]],
    ["th", "ผมรักหมา", ["หมา", "รัก"]],
    ["hi", "मुझे कुत्ते पसंद हैं", ["कुत्ते", "पसंद"]],
  ] as const)("keeps and finds what is said in %s", async (language, text, wanted) => {
    await library.run("library.set-languages", { languages: [language] });
    await addClip();
    await index();
    await library.run("model.download", { model: "speech" });
    await expect.poll(async () => (await steps()).speech.done).toBe(1);

    for (const typed of wanted) {
      const { found } = await library.run("moments.search", { searchIn: ["speech"], text: typed });
      expect(found[0]?.said?.text, typed).toBe(text);
    }
  });

  it("can leave speech out of a search, or look at nothing else", async () => {
    await hear();
    const only = await library.run("moments.search", { searchIn: ["speech"], text: "death" });
    expect(only.found.map(({ reasons }) => reasons)).toEqual([["speech"]]);
    const without = await library.run("moments.search", { searchIn: ["name"], text: "death" });
    expect(without.found).toEqual([]);
  });

  it("keeps a corrected text, and finds it by the new words", async () => {
    const { read, sentence } = await hear();
    await library.run("speech.correct", { id: sentence.id, text: "welcome home" });
    expect(await read()).toMatchObject([{ isConfirmed: true, text: "welcome home" }]);
    expect(await saysSo("welcome home")).toBe(true);
    expect(await saysSo("till death")).toBe(false);
  });

  it("removes a sentence when the text is emptied", async () => {
    const { read, sentence } = await hear();
    await library.run("speech.correct", { id: sentence.id, text: "" });
    expect(await read()).toEqual([]);
  });

  it("recognizes again only in a language that was chosen", async () => {
    const { sentence } = await hear();
    await expect(
      library.run("speech.set-language", { id: sentence.id, language: "de" }),
    ).rejects.toThrow("Settings");
  });

  it("recognizes a sentence again in another language", async () => {
    const { read, sentence } = await hear();
    await library.run("speech.set-language", { id: sentence.id, language: "en" });
    expect(await read()).toMatchObject([{ isConfirmed: false, language: "en", text: "en again" }]);
  });

  it("listens again when the content of the file changes", async () => {
    const { sentence } = await hear();
    await library.run("speech.correct", { id: sentence.id, text: "welcome home" });
    await addClip(90);
    library.reopen();
    await expect.poll(() => saysSo("till death"), { timeout: 10_000 }).toBe(true);
    expect(await saysSo("welcome home")).toBe(false);
  });

  it("has nothing to hear in a photo", async () => {
    await makePhoto(path.join(library.footage, "photo.jpg"));
    await index();
    expect((await steps()).speech).toMatchObject({ done: 0, waiting: 0 });
  });

  it("does not stop the other steps when its process keeps ending", async () => {
    library.speakerControl.endsOn = () => true;
    await addClip();
    await index();
    await library.run("model.download", { model: "speech" });
    await expect.poll(async () => (await steps()).speech.failed, { timeout: 10_000 }).toBe(1);
    await library.settle();
    expect(await steps()).toMatchObject({ embed: { done: 1 }, measure: { done: 1 } });
    expect((await library.run("indexing.status", {})).problem).toBe("");
  }, 20_000);
});
