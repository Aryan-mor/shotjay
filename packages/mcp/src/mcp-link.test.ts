import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { createServer, request } from "node:http";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestLibrary, type TestLibrary } from "@packages/core/test-library";
import { makeFilm, makePhoto } from "@packages/media/test-media";
import { openMcpLink, type Access, type AccessStore, type McpLink } from "./mcp-link";

/** A test indexes files with ffmpeg. */
vi.setConfig({ testTimeout: 60_000 });

interface Setup {
  mcpServers: { shotjay: { headers: { Authorization: string }; url: string } };
}

const createMemoryStore = (): AccessStore => {
  let saved: Access | undefined;
  return {
    read: () => Promise.resolve(saved),
    write: (access) => {
      saved = access;
      return Promise.resolve();
    },
  };
};

const onChange = vi.fn();
let library: TestLibrary;
let current: TestLibrary;
let store: AccessStore;
let link: McpLink;
let clients: Client[];

const open = (port = 0): Promise<McpLink> =>
  openMcpLink({ context: () => current.context(), onChange, port, store, version: "1.2.3" });

const access = (): Setup["mcpServers"]["shotjay"] => {
  const setup = JSON.parse(link.setup("json") ?? "") as Setup;
  return setup.mcpServers.shotjay;
};

const connect = async ({ headers, url } = access()): Promise<Client> => {
  const client = new Client({ name: "test", version: "1.0.0" });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(url), { requestInit: { headers: { ...headers } } }),
  );
  clients.push(client);
  return client;
};

const call = async (client: Client, name: string, input: Record<string, unknown>) => {
  const { content, isError } = await client.callTool({ arguments: input, name });
  const [first] = content;
  return { content, isError: isError ?? false, text: first?.type === "text" ? first.text : "" };
};

const answer = async <Value>(
  client: Client,
  name: string,
  input: Record<string, unknown>,
): Promise<Value> => {
  const { isError, text } = await call(client, name, input);
  if (isError) {
    throw new Error(text);
  }
  return (text === "Done" ? undefined : JSON.parse(text)) as Value;
};

const toolNames = async (client: Client): Promise<string[]> =>
  (await client.listTools()).tools.map(({ name }) => name);

/** A bare request, because `fetch` does not let a caller choose the `Host`. */
const statusFor = async (headers: Record<string, string>, pathname = "/mcp"): Promise<unknown> => {
  const { headers: right, url } = access();
  const sent = request(new URL(pathname, url), {
    headers: { ...right, ...headers },
    method: "POST",
  });
  sent.end("{}");
  const [response] = (await once(sent, "response")) as [{ statusCode: number }];
  return response.statusCode;
};

beforeEach(async () => {
  onChange.mockClear();
  clients = [];
  library = await createTestLibrary();
  current = library;
  store = createMemoryStore();
  link = await open();
});

afterEach(async () => {
  await Promise.all(clients.map((client) => client.close()));
  await link.close();
  await library.dispose();
});

const SHOTS = 20;

const indexFootage = async (): Promise<void> => {
  for (let seed = 1; seed < SHOTS; seed += 1) {
    await makePhoto(path.join(library.footage, `${seed}.jpg`), seed);
  }
  await makeFilm(path.join(library.footage, "film.mp4"));
  const { id } = await library.run("sources.add", { path: library.footage });
  await library.settle();
  await library.run("sources.start", { id });
  await library.settle();
};

interface Moment {
  id: string;
  kind: string;
}

interface Reel {
  items: { id: string; kind: string }[];
}

describe("the tools", () => {
  it("build, reorder and export a 20-shot reel, and cannot delete it", async () => {
    await indexFootage();
    await link.turnOn();
    const client = await connect();

    const ids = await answer<string[]>(client, "moments_find", {});
    const moments = await answer<Moment[]>(client, "moments_read", { ids });
    const pictures = await call(client, "moments_pictures", { ids: ids.slice(0, 2) });
    expect(pictures.content.map(({ type }) => type)).toEqual(["text", "image", "text", "image"]);

    const id = await answer<string>(client, "reels_create", { name: "Highlights" });
    for (const moment of moments.slice(0, SHOTS)) {
      await answer(client, "reels_add", { id, momentId: moment.id });
    }
    const { items } = await answer<Reel>(client, "reels_read", { id });
    expect(items).toHaveLength(SHOTS);

    const itemIds = items.map((item) => item.id).toReversed();
    await answer(client, "reels_reorder", { id, itemIds });
    const video = items.find((item) => item.kind === "video");
    await answer(client, "reels_set-range", { end: 2000, itemId: video?.id, start: 500 });
    const file = await answer<string>(client, "reels_export", { format: "otio", id });
    expect(path.dirname(file)).toBe(path.join(library.root, "library", "exports"));
    expect(await readFile(file, "utf8")).toContain("film.mp4");
    expect(onChange).toHaveBeenCalled();

    expect(await toolNames(client)).not.toContain("reels_delete");
    await expect(client.callTool({ arguments: { id }, name: "reels_delete" })).rejects.toThrow();
    expect(await library.run("reels.list", {})).toHaveLength(1);
  });

  it("say which ones replace or remove something", async () => {
    await link.turnOn();
    const { tools } = await (await connect()).listTools();
    const destructive = tools.filter(({ annotations }) => annotations?.destructiveHint);
    expect(destructive.map(({ name }) => name).toSorted()).toEqual([
      "films_change-shots",
      "films_save",
      "films_stop",
      "moments_suggest-labels",
      "reels_remove-item",
      "reels_reorder",
      "reels_save",
      "reels_set-range",
    ]);
  });

  it("hide names and spoken words until the user allows them", async () => {
    await link.turnOn();
    const client = await connect();
    expect(await toolNames(client)).not.toContain("speech_read");
    await link.setShowsPrivate(true);
    expect(await toolNames(client)).toContain("speech_read");
  });

  it("work on the library that is open now", async () => {
    await link.turnOn();
    const client = await connect();
    await answer(client, "reels_create", { name: "First" });
    const other = await createTestLibrary();
    current = other;
    expect(await answer(client, "reels_list", {})).toEqual([]);
    current = library;
    await other.dispose();
  });
});

describe("the door", () => {
  it("is closed until the user turns it on, and again after turning it off", async () => {
    expect(link.status()).toEqual({ showsPrivate: false, state: "off" });
    expect(link.setup("json")).toBeUndefined();
    await link.setShowsPrivate(true);
    expect(await link.turnOn()).toEqual({ showsPrivate: true, state: "on" });
    const old = access();
    await connect();
    expect(await link.turnOff()).toEqual({ showsPrivate: true, state: "off" });
    await expect(connect(old)).rejects.toThrow();
    expect(await store.read()).toEqual({ showsPrivate: true });
  });

  it.each([
    ["no token", { authorization: "" }, 401],
    ["a wrong token", { authorization: `Bearer ${"0".repeat(64)}` }, 401],
    ["a website", { origin: "https://example.com" }, 403],
    ["a website on this computer", { origin: "http://localhost:3000" }, 403],
    ["a page without an origin", { origin: "null" }, 403],
    ["another host name", { host: "example.com" }, 403],
  ])("refuses %s", async (_case, headers, status) => {
    await link.turnOn();
    expect(await statusFor(headers)).toBe(status);
  });

  it("serves nothing next to the MCP address", async () => {
    await link.turnOn();
    expect(await statusFor({}, "/other")).toBe(404);
  });

  it("locks out the old token after a new one is made", async () => {
    await link.turnOn();
    const old = access();
    await connect();
    await link.renewToken();
    await expect(connect({ ...access(), headers: old.headers })).rejects.toThrow();
    await expect(connect()).resolves.toBeDefined();
  });

  it("keeps the token after a restart", async () => {
    await link.turnOn();
    const before = access();
    await link.close();
    link = await open(Number(new URL(before.url).port));
    expect(access()).toEqual(before);
    await expect(connect()).resolves.toBeDefined();
  });

  it("explains a port that is in use, and works once it is free", async () => {
    const other = createServer().listen(0, "127.0.0.1");
    await once(other, "listening");
    const address = other.address();
    const port = typeof address === "object" && address ? address.port : 0;
    await link.close();
    link = await open(port);
    const status = await link.turnOn();
    expect(status).toMatchObject({ state: "unavailable" });
    expect(status).toHaveProperty("problem", expect.stringContaining(`using port ${port}`));

    other.close();
    await once(other, "close");
    expect(await link.turnOn()).toMatchObject({ state: "on" });
  });
});

describe("the setup text", () => {
  it("is one command for Claude Code, with the header last", async () => {
    await link.turnOn();
    const { headers, url } = access();
    expect(link.setup("claudeCode")).toBe(
      `claude mcp add --scope user --transport http shotjay ${url} --header "Authorization: ${headers.Authorization}"`,
    );
  });
});
