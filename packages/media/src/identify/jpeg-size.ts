import type { FileHandle } from "node:fs/promises";
import { readPart } from "../read-part";

const JPEG_START = 0xff_d8;
const HEADER_LENGTH = 9;
const MAX_SEGMENTS = 500;

/** Start-of-frame markers hold the size. The three others in this range mean something else. */
const isFrameMarker = (marker: number): boolean =>
  marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);

/**
 * Reads the size of the picture from the header, without reading the whole photo.
 * Undefined when the file is not a JPEG.
 */
export const readJpegSize = async (
  file: FileHandle,
): Promise<undefined | { height: number; width: number }> => {
  const start = await readPart(file, 0, 2);
  if (start.length < 2 || start.readUInt16BE(0) !== JPEG_START) {
    return undefined;
  }
  let position = 2;
  for (let count = 0; count < MAX_SEGMENTS; count += 1) {
    const header = await readPart(file, position, HEADER_LENGTH);
    if (header.length < HEADER_LENGTH || header[0] !== 0xff) {
      break;
    }
    if (isFrameMarker(header.readUInt8(1))) {
      return { height: header.readUInt16BE(5), width: header.readUInt16BE(7) };
    }
    position += 2 + header.readUInt16BE(2);
  }
  throw new Error("This photo is damaged: its size could not be read");
};
