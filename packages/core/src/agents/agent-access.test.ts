import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeClip, makePhoto } from "@packages/media/test-media";
import { COMMAND_LIST } from "../commands";
import { createTestLibrary, type TestLibrary } from "../test-library";
import { agentCommands, runForAgent } from "./agent-access";

/** Each test runs ffmpeg many times. */
vi.setConfig({ testTimeout: 30_000 });

const HIDDEN = { hidesPrivate: true };
const SHOWN = { hidesPrivate: false };

let library: TestLibrary;

beforeEach(async () => {
  library = await createTestLibrary({ hasFaces: true, hasSpeech: true });
});

afterEach(async () => {
  await library.dispose();
});

const context = () => library.context();

const index = async (): Promise<void> => {
  const { id } = await library.run("sources.add", { path: library.footage });
  await library.settle();
  await library.run("sources.start", { id });
  await library.settle();
};

/** The answer of a command that worked, or else the problem. */
const ask = async (name: string, input: unknown, rules = HIDDEN): Promise<unknown> => {
  const result = await runForAgent(context(), name, input, rules);
  return result.ok ? result.value : result.problem;
};

describe("runForAgent", () => {
  it("runs no command that only a person may", async () => {
    const forPersons = COMMAND_LIST.filter(({ agents }) => !agents);
    for (const { name } of forPersons) {
      expect(await ask(name, {}, SHOWN)).toBe("Agents may not do this");
    }
    const offered = agentCommands(SHOWN).map(({ name }) => name);
    expect(forPersons.filter(({ name }) => offered.includes(name))).toEqual([]);
    expect(offered).not.toContain("reels.delete");
  });

  it("gives ids a part at a time", async () => {
    for (const seed of [1, 2, 3]) {
      await makePhoto(path.join(library.footage, `${seed}.jpg`), seed);
    }
    await index();
    const all = (await ask("moments.find", {})) as string[];
    expect(all).toHaveLength(3);
    expect(await ask("moments.find", { limit: 2, offset: 2 })).toEqual(all.slice(2));
    const tooMany = Array.from({ length: 41 }, () => all[0]);
    expect(await ask("moments.read", { ids: tooMany })).toContain("at most 40");
    const pictures = (await ask("moments.pictures", { ids: all })) as { jpeg: string }[];
    expect(pictures).toHaveLength(3);
    // How every JPEG file starts.
    expect(pictures[0]?.jpeg.startsWith("/9j/")).toBe(true);
  });

  it("gives no names and no spoken words away while they are hidden", async () => {
    await makePhoto(path.join(library.footage, "portrait.jpg"), 1);
    await makeClip(path.join(library.footage, "clip.mp4"));
    await index();
    await expect.poll(async () => (await library.run("people.list", {})).people.length).not.toBe(0);
    const { people } = await library.run("people.list", {});
    const id = people[0]?.id ?? "";
    await library.run("people.rename", { id, name: "Zed" });
    const named = await library.run("moments.search", { text: "zed" });
    const spoken = await library.run("moments.search", { text: "till death" });
    expect(named.people).toHaveLength(1);
    expect(spoken.found.some(({ said }) => said)).toBe(true);
    const momentId = spoken.found.find(({ said }) => said)?.id;

    for (const text of ["zed", "till death"]) {
      const answer = (await ask("moments.search", { text })) as typeof named;
      expect(answer.people).toEqual([]);
      expect(answer.found.flatMap(({ reasons }) => reasons)).not.toContain("person");
      expect(answer.found.flatMap(({ reasons }) => reasons)).not.toContain("speech");
      expect(answer.found.some(({ said }) => said)).toBe(false);
    }
    expect(await ask("moments.search", { text: "zed", searchIn: ["speech"] })).toContain("hidden");
    expect(await ask("moments.find", { people: [id] })).toContain("hidden");
    expect(await ask("moments.count", { people: [id] })).toContain("hidden");
    const search = (rules: typeof HIDDEN) =>
      agentCommands(rules).find(({ name }) => name === "moments.search")?.description;
    expect(search(HIDDEN)).toContain("neither is searched");
    expect(search(SHOWN)).not.toContain("neither is searched");
    for (const name of ["speech.read", "people.in-moment", "people.names"]) {
      expect(await ask(name, { momentId })).toBe("Agents may not do this");
    }

    expect(await ask("people.names", {}, SHOWN)).toEqual([{ id, name: "Zed" }]);
    expect(await ask("speech.read", { momentId }, SHOWN)).not.toEqual([]);
  });
});
