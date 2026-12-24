import path from "node:path";
import type { MediaKind } from "@packages/db/files/file-schema";

const VIDEO_EXTENSIONS = new Set([
  ".avi",
  ".m2ts",
  ".m4v",
  ".mkv",
  ".mov",
  ".mp4",
  ".mts",
  ".mxf",
  ".webm",
]);

export const PHOTO_EXTENSIONS: ReadonlySet<string> = new Set([
  ".heic",
  ".heif",
  ".jpeg",
  ".jpg",
  ".png",
  ".tif",
  ".tiff",
  ".webp",
]);

/** Undefined for a file that Shotjay does not index. */
export const mediaKindOf = (name: string): MediaKind | undefined => {
  const extension = path.extname(name).toLowerCase();
  if (VIDEO_EXTENSIONS.has(extension)) {
    return "video";
  }
  return PHOTO_EXTENSIONS.has(extension) ? "photo" : undefined;
};
