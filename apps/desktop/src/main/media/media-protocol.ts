import { protocol } from "electron";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { MEDIA_SCHEME } from "../../shared/media-url";
import { mediaFile, parseRange, type ByteRange } from "./media-file";

const TYPES: Record<string, string> = { ".jpg": "image/jpeg", ".mp4": "video/mp4" };

/** Has to run before the app is ready. */
export const allowMediaScheme = (): void => {
  protocol.registerSchemesAsPrivileged([
    { privileges: { secure: true, standard: true, stream: true }, scheme: MEDIA_SCHEME },
  ]);
};

const sizeOf = async (file: string): Promise<number | undefined> => {
  try {
    return (await stat(file)).size;
  } catch {
    return undefined;
  }
};

const read = (file: string, range?: ByteRange): BodyInit =>
  // The two types describe the same web stream, once from Node.js and once from the browser.
  Readable.toWeb(createReadStream(file, range)) as ReadableStream;

const answer = async (request: Request, library: string): Promise<Response> => {
  const file = mediaFile(request.url, library);
  const size = file && (await sizeOf(file));
  if (!file || !size) {
    return new Response(null, { status: 404 });
  }
  const headers = {
    "Accept-Ranges": "bytes",
    "Content-Type": TYPES[path.extname(file)] ?? "",
  };
  const wanted = request.headers.get("Range");
  if (!wanted) {
    return new Response(read(file), { headers: { ...headers, "Content-Length": String(size) } });
  }
  const range = parseRange(wanted, size);
  if (!range) {
    return new Response(null, { headers: { "Content-Range": `bytes */${size}` }, status: 416 });
  }
  return new Response(read(file, range), {
    headers: {
      ...headers,
      "Content-Length": String(range.end - range.start + 1),
      "Content-Range": `bytes ${range.start}-${range.end}/${size}`,
    },
    status: 206,
  });
};

/** Lets the UI show the pictures and previews of the library that is open. */
export const serveMedia = (libraryFolder: () => string): void => {
  protocol.handle(MEDIA_SCHEME, (request) => answer(request, libraryFolder()));
};
