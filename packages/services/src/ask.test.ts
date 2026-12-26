import { afterEach, expect, test, vi } from "vitest";
import { askModel, type Ask } from "./ask";
import { serviceSchema, type Service } from "./service-schema";

const ID = "7d1c1f3e-7a52-4c3e-9f0e-2f1d6a0b8c11";
const PRICES = {
  data: [
    { id: "anthropic/claude-opus-5.6", pricing: { completion: "0.00002", prompt: "0.000004" } },
    { id: "some/model", pricing: { completion: "0.001", prompt: "0.0001" } },
  ],
};

const service = (parts: Partial<Service>): Service =>
  serviceSchema.parse({ id: ID, key: "test", kind: "openrouter", name: "Test", ...parts });

const stream = (events: readonly string[]): Response =>
  new Response(events.map((event) => `data: ${event}\n\n`).join(""), {
    headers: { "content-type": "text/event-stream" },
  });

const chatAnswer = (text: string): Response =>
  stream([
    `{"id":"1","choices":[{"index":0,"delta":{"role":"assistant","content":"${text}"}}]}`,
    '{"id":"1","choices":[{"index":0,"delta":{},"finish_reason":"stop"}],"usage":{"prompt_tokens":100,"completion_tokens":10,"total_tokens":110}}',
  ]);

interface Sent {
  body: string;
  url: string;
}

const longestAnswer = ({ body }: Sent): number => Number(/"max_tokens":(\d+)/.exec(body)?.[1]);

/** Answers the price list and the question, and keeps what was sent. */
const fakeServices = (answer: () => Response): Sent[] => {
  const sent: Sent[] = [];
  vi.stubGlobal("fetch", (url: string | URL | Request, init?: RequestInit) => {
    const address = url instanceof Request ? url.url : String(url);
    if (address.endsWith("/models")) {
      return Promise.resolve(Response.json(PRICES));
    }
    sent.push({ body: typeof init?.body === "string" ? init.body : "", url: address });
    return Promise.resolve(answer());
  });
  return sent;
};

const ask = (parts: Partial<Ask>): Ask => ({
  budget: 100,
  model: "some/model",
  question: { rules: "The rules", turns: [{ role: "user", text: "The question" }] },
  service: service({}),
  signal: new AbortController().signal,
  ...parts,
});

afterEach(() => {
  vi.unstubAllGlobals();
});

test("asks a service with its pictures and counts the cost", async () => {
  const sent = fakeServices(() => chatAnswer("Hello"));
  const turns = [
    { pictures: [{ jpeg: "QUJD", label: "First" }], role: "user" as const, text: "Look" },
  ];
  const answer = await askModel(ask({ question: { rules: "The rules", turns } }));
  expect(answer.text).toBe("Hello");
  expect(answer.cost).toBeCloseTo(100 * 0.0001 + 10 * 0.001);
  expect(sent[0]?.url).toBe("https://openrouter.ai/api/v1/chat/completions");
  expect(sent[0]?.body).toContain("data:image/jpeg;base64,QUJD");
});

test("shortens the answer to what the budget allows, and stops before it is too short", async () => {
  const sent = fakeServices(() => chatAnswer("Hello"));
  await askModel(ask({ budget: 6 }));
  expect(sent.map(longestAnswer)[0]).toBeLessThanOrEqual(6000);
  await expect(askModel(ask({ budget: 1 }))).rejects.toThrow("more than your limit");
  expect(sent).toHaveLength(1);
});

test("asks nothing when a large service has no known price", async () => {
  const sent = fakeServices(() => chatAnswer("Hello"));
  await expect(askModel(ask({ model: "new/model" }))).rejects.toThrow("not known");
  expect(sent).toEqual([]);
});

test("does not know the price of an own service, and asks its address", async () => {
  const sent = fakeServices(() => chatAnswer("Hello"));
  const own = service({ key: "", kind: "custom", url: "http://127.0.0.1:9/v1" });
  const answer = await askModel(ask({ budget: 0, service: own }));
  expect(answer).toEqual({ cost: null, text: "Hello" });
  expect(sent[0]?.url).toBe("http://127.0.0.1:9/v1/chat/completions");
});

test("asks Anthropic in its own way", async () => {
  const sent = fakeServices(() =>
    stream([
      '{"type":"message_start","message":{"id":"1","model":"m","role":"assistant","content":[],"usage":{"input_tokens":50}}}',
      '{"type":"content_block_start","index":0,"content_block":{"type":"text","text":""}}',
      '{"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"Hi"}}',
      '{"type":"content_block_stop","index":0}',
      '{"type":"message_delta","delta":{"stop_reason":"end_turn"},"usage":{"output_tokens":5}}',
      '{"type":"message_stop"}',
    ]),
  );
  const anthropic = service({ kind: "anthropic" });
  const answer = await askModel(ask({ model: "claude-opus-5-6", service: anthropic }));
  expect(answer.text).toBe("Hi");
  expect(answer.cost).toBeCloseTo(50 * 0.000_004 + 5 * 0.000_02);
  expect(sent[0]?.url).toBe("https://api.anthropic.com/v1/messages");
  expect(sent[0]?.body).toContain('"fallbacks":"default"');
});

test.each(["claude-opus-5-6-20261221", "claude-opus-5-6-2026-12-21", "claude-opus-5-6-latest"])(
  "knows the price of %s, which the price list has without its date",
  async (model) => {
    fakeServices(() => chatAnswer("Hello"));
    const router = service({ kind: "openrouter" });
    const { cost } = await askModel(ask({ model: `anthropic/${model}`, service: router }));
    expect(cost).toBeCloseTo(100 * 0.000_004 + 10 * 0.000_02);
  },
);

test("gives the question to a command on its standard input", async () => {
  const command = `node -e "process.stdin.on('data', (d) => process.stdout.write(String(d).toUpperCase()))"`;
  const own = service({ command, key: "", kind: "command" });
  const { cost, text } = await askModel(ask({ service: own }));
  expect(cost).toBeNull();
  expect(text).toContain("THE RULES");
  expect(text).toContain("THE QUESTION");
});

test("tells why a command failed, and can stop one", async () => {
  const failing = service({
    command: `node -e "console.error('No luck'); process.exit(2)"`,
    key: "",
    kind: "command",
  });
  await expect(askModel(ask({ service: failing }))).rejects.toThrow("No luck");
  const endless = service({
    command: `node -e "setInterval(() => 1, 1000)"`,
    key: "",
    kind: "command",
  });
  await expect(
    askModel(ask({ service: endless, signal: AbortSignal.timeout(300) })),
  ).rejects.toThrow("stopped");
});

test("gives a model of Ollama enough room for the question", async () => {
  const sent = fakeServices(
    () => new Response('{"message":{"content":"Hel"}}\n{"message":{"content":"lo"},"done":true}\n'),
  );
  const own = service({ key: "", kind: "ollama" });
  const question = { rules: "r".repeat(50_000), turns: [{ role: "user" as const, text: "Look" }] };
  expect(await askModel(ask({ budget: 0, question, service: own }))).toEqual({
    cost: 0,
    text: "Hello",
  });
  expect(sent[0]?.url).toBe("http://127.0.0.1:11434/api/chat");
  expect(Number(/"num_ctx":(\d+)/.exec(sent[0]?.body ?? "")?.[1])).toBeGreaterThan(28_000);
});
