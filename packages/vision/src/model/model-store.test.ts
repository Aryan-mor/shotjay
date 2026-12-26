import { createHash, randomBytes } from "node:crypto";
import { statSync } from "node:fs";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ModelFile } from "./model-files";
import { createModelStore, type ModelStore } from "./model-store";

const CONTENT = randomBytes(300_000);
/** When the server cuts the connection in its first answer. */
const CUT = 100_000;

let folder: string;
let server: Server;
/** The `Range` header of each request. */
let ranges: (string | undefined)[];
let breaksFirst: boolean;
let sent: Buffer;

beforeEach(async () => {
  folder = await mkdtemp(path.join(tmpdir(), "shotjay-model-"));
  ranges = [];
  breaksFirst = false;
  sent = CONTENT;
  server = createServer((request, response) => {
    const { range } = request.headers;
    ranges.push(range);
    const start = Number(/^bytes=(\d+)-$/.exec(range ?? "")?.[1] ?? 0);
    response.writeHead(range ? 206 : 200, { "Content-Length": sent.length - start });
    if (breaksFirst && ranges.length === 1) {
      response.write(sent.subarray(0, CUT));
      // Cut only when it is all on disk: a reset may drop what the reader has not taken yet.
      const part = path.join(folder, "test", "model.onnx.part");
      void vi
        .waitFor(
          () => {
            // A user who stops closes the connection, and then the part may never get this long.
            if (!request.socket.destroyed) {
              expect(statSync(part).size).toBe(CUT);
            }
          },
          { timeout: 4000 },
        )
        .then(() => response.destroy());
      return;
    }
    response.end(sent.subarray(start));
  });
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });
});

afterEach(async () => {
  server.closeAllConnections();
  server.close();
  await rm(folder, { recursive: true });
});

type Checksum = { gitBlob: string } | { sha256: string };

const SHA_256: Checksum = { sha256: createHash("sha256").update(CONTENT).digest("hex") };

/** A store with one file, to which `choose` can add a second one. */
const createStore = (checksum: Checksum = SHA_256): ModelStore => {
  const { port } = server.address() as AddressInfo;
  const fileOf = (name: string): ModelFile => ({
    ...checksum,
    name,
    size: CONTENT.length,
    url: `http://127.0.0.1:${port}/${name}`,
  });
  const first = fileOf("model.onnx");
  const select = (chosen: readonly string[]): ModelFile[] => [
    first,
    ...chosen.map((name) => fileOf(`${name}.onnx`)),
  ];
  const model = { files: [first], folder: "test", name: "test model", select };
  return createModelStore({ fetch, folder, model });
};

const download = (store: ModelStore): Promise<void> =>
  new Promise((resolve) => {
    const stop = store.listen(() => {
      if (store.state().status !== "downloading") {
        stop();
        resolve();
      }
    });
    store.download();
  });

const place = (store: ModelStore, name = "model.onnx"): string => path.join(store.folder, name);

describe("model store", () => {
  it("downloads the model once, and knows it the next time", async () => {
    const store = createStore();
    expect(store.state()).toMatchObject({ percent: 0, status: "missing" });
    await download(store);
    expect(store.state()).toMatchObject({ percent: 100, problem: "", status: "ready" });
    expect(await readFile(place(store))).toEqual(CONTENT);
    const later = createStore();
    later.download();
    expect(later.state().status).toBe("ready");
    expect(ranges).toEqual([undefined]);
  });

  it("goes on where a broken connection stopped", async () => {
    breaksFirst = true;
    const store = createStore();
    await download(store);
    expect(store.state().status).toBe("missing");
    expect(store.state().problem).not.toBe("");
    const later = createStore();
    expect(later.state().percent).toBeGreaterThan(0);
    await download(later);
    expect(later.state().status).toBe("ready");
    expect(ranges).toEqual([undefined, `bytes=${CUT}-`]);
    expect(await readFile(place(later))).toEqual(CONTENT);
  });

  it("removes a file with the wrong content", async () => {
    sent = randomBytes(CONTENT.length);
    const store = createStore();
    await download(store);
    expect(store.state()).toMatchObject({ status: "missing" });
    expect(store.state().problem).toContain("not the expected one");
    expect(await readdir(store.folder)).toEqual([]);
  });

  it("starts over when the part from before is longer than the file", async () => {
    const store = createStore();
    await download(store);
    await rm(place(store));
    await writeFile(place(store, "model.onnx.part"), Buffer.concat([CONTENT, CONTENT]));
    const later = createStore();
    await download(later);
    expect(later.state().status).toBe("missing");
    await download(later);
    expect(later.state().status).toBe("ready");
  });

  it("keeps the part when the user stops the download", async () => {
    breaksFirst = true;
    const store = createStore();
    const stop = store.listen(() => {
      if (store.state().percent > 0) {
        stop();
        store.cancel();
      }
    });
    await download(store);
    expect(store.state()).toMatchObject({ problem: "", status: "missing" });
    expect(await readdir(store.folder)).toEqual(["model.onnx.part"]);
  });

  it("can check a file by the id that git gives its content", async () => {
    const gitBlob = createHash("sha1").update(`blob ${CONTENT.length}\0`).update(CONTENT);
    const store = createStore({ gitBlob: gitBlob.digest("hex") });
    await download(store);
    expect(store.state().status).toBe("ready");
    sent = randomBytes(CONTENT.length);
    await rm(place(store));
    const later = createStore({ gitBlob: "0".repeat(40) });
    await download(later);
    expect(later.state().problem).toContain("not the expected one");
  });

  it("asks only for the files of the current choice", async () => {
    const store = createStore();
    await download(store);
    store.choose(["second"]);
    expect(store.state()).toMatchObject({ remaining: CONTENT.length, status: "missing" });
    await download(store);
    expect(store.state()).toMatchObject({ remaining: 0, status: "ready" });
    expect(await readdir(store.folder)).toEqual(["model.onnx", "second.onnx"]);
    store.choose([]);
    expect(store.state().status).toBe("ready");
  });

  it("loads a damaged file again when the user tries again", async () => {
    const store = createStore();
    await download(store);
    const [name = ""] = await readdir(store.folder);
    await writeFile(path.join(store.folder, name), randomBytes(CONTENT.length));
    store.reject("It does not work");
    expect(store.state()).toMatchObject({ problem: "It does not work", status: "broken" });
    await download(store);
    expect(store.state()).toMatchObject({ problem: "", status: "ready" });
    expect(await readFile(path.join(store.folder, name))).toEqual(CONTENT);
  });
});
