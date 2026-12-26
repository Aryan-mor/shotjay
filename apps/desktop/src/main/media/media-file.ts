import path from "node:path";
import {
  draftFile,
  faceFolder,
  pictureFolder,
  previewFolder,
} from "@packages/core/library/library-paths";
import { filmIdSchema } from "@packages/db/films/film-schema";

const ID = "[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}";
const THUMBNAIL = new RegExp(`^/thumbs/(?<file>${ID})/(?<set>${ID})/(?<picture>\\d{1,12}\\.jpg)$`);
const FACE = new RegExp(`^/faces/(?<file>${ID})/(?<name>${ID}\\.jpg)$`);
const FILM = new RegExp(`^/films/(?<id>${ID})\\.mp4$`);
const PREVIEW = new RegExp(`^/previews/(?<name>${ID}\\.(?:jpg|mp4))$`);

/** The file behind an address of the UI. Every part has a fixed form, so nothing else can be read. */
export const mediaFile = (url: string, library: string): string | undefined => {
  const { pathname } = new URL(url);
  const thumbnail = THUMBNAIL.exec(pathname)?.groups;
  if (thumbnail) {
    const { file = "", picture = "", set = "" } = thumbnail;
    return path.join(pictureFolder(library), file, set, picture);
  }
  const face = FACE.exec(pathname)?.groups;
  if (face) {
    const { file = "", name = "" } = face;
    return path.join(faceFolder(library), file, name);
  }
  const film = FILM.exec(pathname)?.groups?.id;
  if (film) {
    return draftFile(library, filmIdSchema.parse(film));
  }
  const preview = PREVIEW.exec(pathname)?.groups?.name;
  return preview && path.join(previewFolder(library), preview);
};

export interface ByteRange {
  end: number;
  start: number;
}

/** What a `Range` header asks for. Undefined when it asks for nothing that the file has. */
export const parseRange = (header: string, size: number): ByteRange | undefined => {
  const [, from = "", to = ""] = /^bytes=(\d*)-(\d*)$/.exec(header) ?? [];
  if (!from && !to) {
    return undefined;
  }
  const start = from ? Number(from) : Math.max(size - Number(to), 0);
  const end = from && to ? Math.min(Number(to), size - 1) : size - 1;
  return start <= end ? { end, start } : undefined;
};
