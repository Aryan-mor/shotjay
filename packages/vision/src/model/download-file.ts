import { createHash, type Hash } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { rename, rm } from "node:fs/promises";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ModelFile } from "./model-files";

/** Given by the app, because only its own `fetch` knows the proxy settings of the system. */
export type Fetch = (
  url: string,
  init: { headers: Record<string, string>; signal: AbortSignal },
) => Promise<Response>;

const PARTIAL_CONTENT = 206;

interface DownloadParts {
  fetch: Fetch;
  file: ModelFile;
  /** Called with the number of bytes that are there now. */
  onProgress: (received: number) => void;
  signal: AbortSignal;
  target: string;
}

interface Received {
  hash: Hash;
  size: number;
}

const startHash = ({ gitBlob, size }: ModelFile): Hash =>
  gitBlob ? createHash("sha1").update(`blob ${size}\0`) : createHash("sha256");

const isRight = ({ hash }: Received, { gitBlob, sha256 }: ModelFile): boolean =>
  hash.digest("hex") === (gitBlob ?? sha256);

const nothing = (file: ModelFile): Received => ({ hash: startHash(file), size: 0 });

/** What an earlier download left behind, so that a slow connection never has to start over. */
const readPart = async (part: string, file: ModelFile): Promise<Received> => {
  const received = nothing(file);
  try {
    for await (const chunk of createReadStream(part) as AsyncIterable<Buffer>) {
      received.hash.update(chunk);
      received.size += chunk.length;
    }
    return received;
  } catch {
    return nothing(file);
  }
};

/** Whether a file is complete and unchanged. */
export const isExpected = async (place: string, file: ModelFile): Promise<boolean> =>
  isRight(await readPart(place, file), file);

const loadRest = async (
  { fetch, file, onProgress, signal }: DownloadParts,
  part: string,
  before: Received,
): Promise<Received> => {
  const headers: Record<string, string> = before.size > 0 ? { Range: `bytes=${before.size}-` } : {};
  const response = await fetch(file.url, { headers, signal });
  if (!response.ok || !response.body) {
    throw new Error(`The server answered with an error (${response.status})`);
  }
  const continues = response.status === PARTIAL_CONTENT;
  const received = continues ? before : nothing(file);
  const count = new Transform({
    transform: (chunk: Buffer, _encoding, done) => {
      received.hash.update(chunk);
      received.size += chunk.length;
      onProgress(received.size);
      done(null, chunk);
    },
  });
  await pipeline(
    // The two types describe the same web stream, once from Node.js and once from the browser.
    Readable.fromWeb(response.body as Parameters<typeof Readable.fromWeb>[0]),
    count,
    createWriteStream(part, { flags: continues ? "a" : "w" }),
    { signal },
  );
  return received;
};

/** Downloads a file and puts it in its place only when its content is exactly the expected one. */
export const downloadFile = async (parts: DownloadParts): Promise<void> => {
  const { file, target } = parts;
  const part = `${target}.part`;
  const before = await readPart(part, file);
  const isWhole = before.size >= file.size;
  const received = isWhole ? before : await loadRest(parts, part, before);
  if (received.size < file.size) {
    throw new Error("The connection ended too early");
  }
  if (!isRight(received, file)) {
    await rm(part, { force: true });
    throw new Error("The downloaded file is not the expected one, so it was removed");
  }
  await rename(part, target);
};
