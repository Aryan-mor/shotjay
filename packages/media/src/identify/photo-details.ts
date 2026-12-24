import exifr from "exifr";
import type { FileHandle } from "node:fs/promises";
import { z } from "zod";
import { readPart } from "../read-part";
import { cameraName } from "./camera-name";
import type { MediaDetails } from "./file-details";
import { readJpegSize } from "./jpeg-size";
import { pictureOf, probeFile } from "./probe";

/** Cameras write this data at the beginning, and a JPEG cannot hold more than 64 KB of it. */
const EXIF_AREA = 128 * 1024;
const EXIF_TAGS = ["DateTimeOriginal", "Make", "Model", "OffsetTimeOriginal", "Orientation"];
const EXIF_DATE = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}:\d{2}:\d{2})/;
const EXIF_OFFSET = /^[+-]\d{2}:\d{2}/;

/** From this value on, the photo is turned by a quarter. */
const FIRST_TURNED_ORIENTATION = 5;

const exifSchema = z.object({
  DateTimeOriginal: z.string().optional().catch(undefined),
  Make: z.string().optional().catch(undefined),
  Model: z.string().optional().catch(undefined),
  OffsetTimeOriginal: z.string().optional().catch(undefined),
  Orientation: z.number().optional().catch(undefined),
});
type Exif = z.infer<typeof exifSchema>;

/** Many photos have no such data, and damaged data is no reason to leave the photo out. */
const readExif = async (file: FileHandle): Promise<Exif> => {
  const start = await readPart(file, 0, EXIF_AREA);
  try {
    const exif: unknown = await exifr.parse(start, {
      pick: EXIF_TAGS,
      reviveValues: false,
      translateValues: false,
    });
    return exifSchema.parse(exif ?? {});
  } catch {
    return {};
  }
};

/** Without the time zone of the camera, which old cameras do not write, the one of this computer counts. */
const takenAt = (exif: Exif): Date | null => {
  const [, year, month, day, time] = EXIF_DATE.exec(exif.DateTimeOriginal ?? "") ?? [];
  const offset = EXIF_OFFSET.exec(exif.OffsetTimeOriginal ?? "")?.[0] ?? "";
  const date = new Date(`${year}-${month}-${day}T${time}${offset}`);
  return Number.isNaN(date.getTime()) ? null : date;
};

/** ffprobe reads a whole photo to describe it, which took over a second each. JPEG headers take none. */
export const readPhotoDetails = async (path: string, file: FileHandle): Promise<MediaDetails> => {
  const jpegSize = await readJpegSize(file);
  const size = jpegSize ?? pictureOf(await probeFile(path)).size;
  const exif = await readExif(file);
  const isTurned = jpegSize !== undefined && (exif.Orientation ?? 1) >= FIRST_TURNED_ORIENTATION;
  return {
    camera: cameraName(exif.Make, exif.Model),
    capturedAt: takenAt(exif),
    detectedProfile: null,
    duration: null,
    frameRate: null,
    hasSound: false,
    height: isTurned ? size.width : size.height,
    pixelFormat: null,
    videoCodec: null,
    width: isTurned ? size.height : size.width,
  };
};
