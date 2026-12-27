import { createSign } from "node:crypto";
import { z } from "zod";

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SCOPE = "https://www.googleapis.com/auth/cloud-platform";
const HOST = "https://aiplatform.googleapis.com";
const TOKEN_SECONDS = 60 * 60;
const RENEWED_BEFORE_MS = 60 * 1000;
const TIMEOUT_MS = 15_000;
const SHOWN_ERROR_LENGTH = 200;

/* eslint-disable @typescript-eslint/naming-convention -- these are the names Google uses */
/** The parts of a service account key file that are used. It also names the project. */
const keySchema = z.object({
  client_email: z.string().min(1),
  private_key: z.string().min(1),
  project_id: z.string().regex(/^[a-z0-9.:-]+$/),
});
type VertexKey = z.infer<typeof keySchema>;

const tokenSchema = z.object({ access_token: z.string(), expires_in: z.number() });

/* eslint-enable @typescript-eslint/naming-convention */

/** Undefined when the text is not the content of a key file. */
export const readVertexKey = (text: string): undefined | VertexKey => {
  try {
    return keySchema.safeParse(JSON.parse(text)).data;
  } catch {
    // The message of JSON.parse would show a part of the key.
    return undefined;
  }
};

const keyOf = (text: string): VertexKey => {
  const key = readVertexKey(text);
  if (!key) {
    throw new Error("Paste the whole key file of a service account");
  }
  return key;
};

const base64Url = (value: object): string =>
  Buffer.from(JSON.stringify(value)).toString("base64url");

/* eslint-disable @typescript-eslint/naming-convention -- these are the names Google uses */
/** Google gives a token for a request that is signed with the key of the account. */
const signedRequest = ({ client_email, private_key }: VertexKey): string => {
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    aud: TOKEN_URL,
    exp: now + TOKEN_SECONDS,
    iat: now,
    iss: client_email,
    scope: SCOPE,
  };
  const unsigned = `${base64Url({ alg: "RS256", typ: "JWT" })}.${base64Url(claims)}`;
  const signature = createSign("RSA-SHA256").update(unsigned).sign(private_key, "base64url");
  return `${unsigned}.${signature}`;
};

interface Token {
  token: string;
  until: number;
}

const requestToken = async (key: VertexKey): Promise<Token> => {
  const answer = await fetch(TOKEN_URL, {
    body: new URLSearchParams({
      assertion: signedRequest(key),
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
    }),
    method: "POST",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!answer.ok) {
    const said = (await answer.text()).slice(0, SHOWN_ERROR_LENGTH);
    throw new Error(`Google did not take the key. ${answer.status}. ${said}`);
  }
  const { access_token, expires_in } = tokenSchema.parse(await answer.json());
  return { token: access_token, until: Date.now() + expires_in * 1000 - RENEWED_BEFORE_MS };
};

/* eslint-enable @typescript-eslint/naming-convention */

const tokens = new Map<string, Token>();

const accessToken = async (text: string): Promise<string> => {
  const kept = tokens.get(text);
  if (kept && kept.until > Date.now()) {
    return kept.token;
  }
  const next = await requestToken(keyOf(text));
  tokens.set(text, next);
  return next.token;
};

/** Vertex wraps an error in a list, which hides the reason from readers of the OpenAI style. */
const unwrapError = async (answer: Response): Promise<Response> => {
  if (answer.ok) {
    return answer;
  }
  const said = await answer.text();
  return new Response(said.replace(/^\s*\[([\s\S]*)\]\s*$/, "$1"), {
    headers: answer.headers,
    status: answer.status,
  });
};

/** `fetch` for Vertex AI: it signs each request with a token of the service account. */
export const vertexFetch =
  (keyText: string): typeof fetch =>
  async (input, init) => {
    const headers = new Headers(init?.headers);
    headers.set("authorization", `Bearer ${await accessToken(keyText)}`);
    return unwrapError(await fetch(input, { ...init, headers }));
  };

// shortcut: always the global location, add a field when a user needs one region.
/** Where the project of the key answers in the style of OpenAI. */
export const vertexUrl = (keyText: string): string =>
  `${HOST}/v1/projects/${keyOf(keyText).project_id}/locations/global/endpoints/openapi`;

/** Where Google lists its own models. */
export const VERTEX_MODELS_URL = `${HOST}/v1beta1/publishers/google/models`;
