import { existsSync } from "node:fs";
import { appendFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { personIdSchema } from "@packages/db/faces/face-schema";
import { listPersonFaces } from "@packages/db/faces/query";
import { fileIdSchema } from "@packages/db/files/file-schema";
import { makePhoto } from "@packages/media/test-media";
import { createFaceFollower } from "../films/faces-in-shot";
import { FIND_FACES } from "../indexing/tasks";
import { filmTrackFolder } from "../library/library-paths";
import { createTestLibrary, type TestLibrary } from "../test-library";

let library: TestLibrary;

const PHOTOS = ["ann-1.jpg", "ann-2.jpg", "bob-1.jpg"];

const people = async () => (await library.run("people.list", {})).people;

const counts = async () => (await people()).map(({ faces }) => faces);

const search = (text: string) => library.run("moments.search", { text });

beforeEach(async () => {
  library = await createTestLibrary({ hasFaces: true });
  for (const [seed, name] of PHOTOS.entries()) {
    await makePhoto(path.join(library.footage, name), seed);
  }
  const { id } = await library.run("sources.add", { path: library.footage });
  await library.settle();
  await library.run("sources.start", { id });
  await library.settle();
  await vi.waitFor(async () => {
    expect(await counts()).toEqual([2, 1]);
  });
});

afterEach(async () => {
  await library.dispose();
});

describe("people", () => {
  it("can be named and found by their name", async () => {
    const [ann, bob] = await people();
    await library.run("people.rename", { id: ann?.id ?? "", name: "Ann" });
    await library.run("people.rename", { id: bob?.id ?? "", name: "Bob" });

    const found = await search("ann");
    expect(found.people.map(({ name }) => name)).toEqual(["Ann"]);
    expect(found.found).toHaveLength(2);
    expect(found.found[0]?.reasons).toContain("person");
    expect((await search("ann bob")).found).toEqual([]);

    const momentId = found.found[0]?.id ?? "";
    expect(await library.run("people.in-moment", { momentId })).toMatchObject([{ name: "Ann" }]);
  });

  it("are listed with the named ones first", async () => {
    const [, bob] = await people();
    await library.run("people.rename", { id: bob?.id ?? "", name: "Bob" });
    expect(await counts()).toEqual([1, 2]);
  });

  it("can be joined and split, and both can be taken back", async () => {
    const [ann, bob] = await people();
    await library.run("people.join", { from: [bob?.id ?? ""], into: ann?.id ?? "" });
    expect(await counts()).toEqual([3]);
    expect(await library.run("people.undo", {})).toBe(true);
    expect(await counts()).toEqual([2, 1]);

    const { faces } = await library.run("people.read", { id: ann?.id ?? "" });
    await library.run("people.split", { faceIds: [faces[0]?.id ?? ""] });
    expect(await counts()).toEqual([1, 1, 1]);
    // The two are alike, but the user said that they are not the same.
    library.reopen();
    await library.settle();
    expect(await counts()).toEqual([1, 1, 1]);
  });

  it("can be hidden together, and shown by taking it back", async () => {
    const hidden = async () => (await people()).map(({ isHidden }) => isHidden);
    const [ann, bob] = await people();
    await library.run("people.hide", { ids: [ann?.id ?? "", bob?.id ?? ""], isHidden: true });
    expect(await hidden()).toEqual([true, true]);
    await library.run("people.undo", {});
    expect(await hidden()).toEqual([false, false]);
  });

  it("can be said to be different people, and that can be taken back", async () => {
    const [ann, bob] = await people();
    await library.run("people.apart", { into: ann?.id ?? "", one: bob?.id ?? "" });
    expect(await library.run("people.suggestions", {})).toEqual([]);
    expect(await library.run("people.undo", {})).toBe(true);
    expect(await counts()).toEqual([2, 1]);
  });

  it("keep their name when the only file they are in is read again", async () => {
    const [, bob] = await people();
    await library.run("people.rename", { id: bob?.id ?? "", name: "Bob" });
    // Other bytes, so the file is identified and searched for faces again.
    await appendFile(path.join(library.footage, "bob-1.jpg"), "changed");
    const [source] = await library.run("sources.list", {});
    await library.run("sources.scan", { id: source?.id ?? "" });
    await library.settle();

    await vi.waitFor(async () => {
      expect((await search("bob")).found).toHaveLength(1);
    });
    expect(await counts()).toEqual([1, 2]);
  });

  it("stay together after a join that takes back what was said against it", async () => {
    const [ann, bob] = await people();
    const id = ann?.id ?? "";
    await library.run("people.rename", { id, name: "Ann" });
    const { faces } = await library.run("people.read", { id });
    await library.run("people.split", { faceIds: [faces[0]?.id ?? ""] });
    const [, ...others] = await people();
    await library.run("people.apart", { into: id, one: bob?.id ?? "" });
    await library.run("people.join", { from: others.map((other) => other.id), into: id });

    for (const photo of PHOTOS) {
      await appendFile(path.join(library.footage, photo), "changed");
    }
    const [source] = await library.run("sources.list", {});
    await library.run("sources.scan", { id: source?.id ?? "" });
    await library.settle();

    await vi.waitFor(async () => {
      expect((await search("ann")).found).toHaveLength(3);
    });
    expect(await counts()).toEqual([3]);
  });

  it("leave a typed name alone when pictures are not searched", async () => {
    const [ann] = await people();
    await library.run("people.rename", { id: ann?.id ?? "", name: "Ann" });
    const searchIn = ["name" as const, "speech" as const];
    expect(await library.run("moments.search", { searchIn, text: "Ann" })).toMatchObject({
      people: [],
    });
  });

  it("get all they were told back when a join is taken back", async () => {
    const [ann, bob] = await people();
    const { faces } = await library.run("people.read", { id: ann?.id ?? "" });
    await library.run("people.remove-face", { faceIds: [faces[1]?.id ?? ""] });
    await library.run("people.join", { from: [ann?.id ?? ""], into: bob?.id ?? "" });
    await library.run("people.undo", {});
    // Faces in no group are tried again. The removed one must still not be Ann.
    library.reopen();
    await library.settle();

    await vi.waitFor(async () => {
      expect(await counts()).toEqual([1, 1, 1]);
    });
  });

  it("leave no picture behind from a search that ends after all face data was deleted", async () => {
    await library.run("people.delete-all", {});
    let release = (): void => undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    let pictures = "";
    library.control.holds = async (request) => {
      if (request.name === FIND_FACES.name) {
        pictures = FIND_FACES.input.parse(request.input).pictures;
        await held;
      }
    };
    await library.run("people.turn-on", {});
    await vi.waitFor(() => {
      expect(pictures).not.toBe("");
    });

    let isDone = false;
    const deleting = library.run("people.delete-all", {}).then(() => {
      isDone = true;
    });
    await vi.waitFor(() => {
      expect(existsSync(path.dirname(pictures))).toBe(false);
    });
    // The process writes its pictures only now.
    await mkdir(pictures, { recursive: true });
    await writeFile(path.join(pictures, "late.jpg"), "a face");
    expect(isDone).toBe(false);
    release();
    await deleting;
    expect(existsSync(pictures)).toBe(false);
  });

  it("are not saved for a film that is made while all face data is deleted", async () => {
    const [ann] = await people();
    await library.run("people.rename", { id: ann?.id ?? "", name: "Ann" });
    const { db, folder, models, worker } = library.context();
    let asked = false;
    const ask: typeof worker.ask = async (task) => {
      asked = true;
      await library.run("people.delete-all", {});
      return task.output.parse([]);
    };
    const follow = createFaceFollower({ db, folder, models, worker: { ...worker, ask } });
    const [face] = listPersonFaces(db, personIdSchema.parse(ann?.id));
    await follow({ fileId: fileIdSchema.parse(face?.fileId), seconds: 0, start: 0 });
    expect(asked).toBe(true);
    expect(existsSync(filmTrackFolder(folder))).toBe(false);
  });

  it("are not saved by a search that ends after all face data was deleted", async () => {
    await library.run("people.delete-all", {});
    let release = (): void => undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    let isHolding = false;
    library.control.holds = async ({ name }) => {
      if (name === FIND_FACES.name) {
        isHolding = true;
        await held;
      }
    };
    await library.run("people.turn-on", {});
    await vi.waitFor(() => {
      expect(isHolding).toBe(true);
    });

    const deleting = library.run("people.delete-all", {});
    await vi.waitFor(async () => {
      expect(await library.run("people.list", {})).toMatchObject({ areOff: true });
    });
    release();
    await deleting;
    await library.settle();
    expect(await library.run("people.list", {})).toMatchObject({ areOff: true, people: [] });
  });

  it("are gone for good after all face data is deleted, until it is turned on again", async () => {
    await library.run("people.delete-all", {});
    await library.settle();
    expect(await library.run("people.list", {})).toMatchObject({ areOff: true, people: [] });
    library.reopen();
    await library.settle();
    expect(await people()).toEqual([]);

    await library.run("people.turn-on", {});
    await library.settle();
    await vi.waitFor(async () => {
      expect(await counts()).toEqual([2, 1]);
    });
  });
});
