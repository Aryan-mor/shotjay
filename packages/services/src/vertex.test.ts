import { createVerify, generateKeyPairSync } from "node:crypto";
import { afterEach, expect, test, vi } from "vitest";
import { askModel } from "./ask";
import { listModels } from "./list-models";
import { serviceSchema, type Service } from "./service-schema";

const { privateKey, publicKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  privateKeyEncoding: { format: "pem", type: "pkcs8" },
  publicKeyEncoding: { format: "pem", type: "spki" },
});

/* eslint-disable @typescript-eslint/naming-convention -- these are the names Google uses */
/** A new account for each test, so that no test gets the token of another. */
const vertex = (account: string): Service =>
  serviceSchema.parse({
    id: "7d1c1f3e-7a52-4c3e-9f0e-2f1d6a0b8c11",
    key: JSON.stringify({
      client_email: account,
      private_key: privateKey,
      project_id: "a-project",
    }),
    kind: "vertex",
    name: "Vertex",
  });

/* eslint-enable @typescript-eslint/naming-convention */

const PRICES = {
  data: [{ id: "google/some-gemini", pricing: { completion: "0.001", prompt: "0.0001" } }],
};

const ANSWER = [
  '{"id":"1","choices":[{"index":0,"delta":{"role":"assistant","content":"Hi"}}]}',
  '{"id":"1","choices":[{"index":0,"delta":{},"finish_reason":"stop"}],"usage":{"prompt_tokens":100,"completion_tokens":10,"total_tokens":150}}',
]
  .map((event) => `data: ${event}\n\n`)
  .join("");

interface Sent {
  authorization: null | string;
  body: string;
  url: string;
}

const fakeGoogle = (refusal?: string): Sent[] => {
  const sent: Sent[] = [];
  vi.stubGlobal("fetch", (url: string | URL | Request, init?: RequestInit) => {
    const address = url instanceof Request ? url.url : String(url);
    if (address.startsWith("https://openrouter.ai")) {
      return Promise.resolve(Response.json(PRICES));
    }
    const body = init?.body instanceof URLSearchParams ? init.body.toString() : init?.body;
    sent.push({
      authorization: new Headers(init?.headers).get("authorization"),
      body: typeof body === "string" ? body : "",
      url: address,
    });
    if (address.startsWith("https://oauth2.googleapis.com")) {
      // eslint-disable-next-line @typescript-eslint/naming-convention -- the names Google uses
      return Promise.resolve(Response.json({ access_token: "a-token", expires_in: 3600 }));
    }
    if (address.includes("/publishers/google/models")) {
      const isFirst = address.endsWith("pageToken=");
      return Promise.resolve(
        Response.json({
          nextPageToken: isFirst ? "two" : undefined,
          publisherModels: [
            { name: `publishers/google/models/${isFirst ? "gemini-b" : "gemini-a"}` },
            { name: "publishers/google/models/imagen" },
          ],
        }),
      );
    }
    if (refusal !== undefined) {
      return Promise.resolve(new Response(refusal, { status: 403 }));
    }
    return Promise.resolve(
      new Response(ANSWER, { headers: { "content-type": "text/event-stream" } }),
    );
  });
  return sent;
};

afterEach(() => {
  vi.unstubAllGlobals();
});

test("signs in with the key, asks Vertex and counts the cost", async () => {
  const sent = fakeGoogle();
  const ask = () =>
    askModel({
      budget: 100,
      model: "some-gemini",
      question: { rules: "The rules", turns: [{ role: "user", text: "The question" }] },
      service: vertex("asks@a-project.test"),
      signal: new AbortController().signal,
    });
  const answer = await ask();
  await ask();

  expect(answer.text).toBe("Hi");
  // 40 tokens of thought are only in the total, and are paid like output.
  expect(answer.cost).toBeCloseTo(100 * 0.0001 + 50 * 0.001);
  const [signIn, question, ...rest] = sent;
  expect(rest).toHaveLength(1);
  const [header, claims, signature] =
    new URLSearchParams(signIn?.body).get("assertion")?.split(".") ?? [];
  const isSigned = createVerify("RSA-SHA256")
    .update(`${header ?? ""}.${claims ?? ""}`)
    .verify(publicKey, signature ?? "", "base64url");
  expect(isSigned).toBe(true);
  expect(question?.url).toBe(
    "https://aiplatform.googleapis.com/v1/projects/a-project/locations/global/endpoints/openapi/chat/completions",
  );
  expect(question?.authorization).toBe("Bearer a-token");
  expect(question?.body).toContain('"model":"google/some-gemini"');
  expect(question?.body).not.toContain("PRIVATE KEY");
});

test("says why Vertex refused", async () => {
  fakeGoogle('[{\n  "error": { "code": 403, "message": "Billing is off." }\n}]');
  const asked = askModel({
    budget: 100,
    model: "some-gemini",
    question: { rules: "The rules", turns: [{ role: "user", text: "The question" }] },
    service: vertex("refused@a-project.test"),
    signal: new AbortController().signal,
  });
  await expect(asked).rejects.toThrow("Billing is off.");
});

test("lists the Gemini models of all pages", async () => {
  fakeGoogle();
  expect(await listModels(vertex("lists@a-project.test"))).toEqual(["gemini-a", "gemini-b"]);
});

test("takes only the content of a key file", () => {
  const save = () =>
    serviceSchema.parse({ ...vertex("saves@a-project.test"), key: "AIza-not-a-key-file" });
  expect(save).toThrow("key file");
});
