import type { FileHandle } from "node:fs/promises";
import type { ColorProfile } from "@packages/db/files/color-profile";
import { readPart } from "../read-part";
import { cameraName } from "./camera-name";

const BOX_HEADER_LENGTH = 16;
const MIN_BOX_LENGTH = 8;
const LONG_BOX = 1;
const MAX_BOXES = 1000;
const MAX_METADATA_LENGTH = 1024 * 1024;

interface Box {
  length: number;
  position: number;
}

const boxLength = (header: Buffer): number =>
  header.readUInt32BE(0) === LONG_BOX && header.length === BOX_HEADER_LENGTH
    ? Number(header.readBigUInt64BE(8))
    : header.readUInt32BE(0);

/** An MP4 file is a row of boxes. Sony puts its own description into the "meta" box between them. */
const findMetadataBox = async (file: FileHandle): Promise<Box | undefined> => {
  let position = 0;
  for (let count = 0; count < MAX_BOXES; count += 1) {
    const header = await readPart(file, position, BOX_HEADER_LENGTH);
    if (header.length < MIN_BOX_LENGTH) {
      return undefined;
    }
    const length = boxLength(header);
    if (header.toString("latin1", 4, 8) === "meta") {
      return { length, position };
    }
    if (length < MIN_BOX_LENGTH) {
      return undefined;
    }
    position += length;
  }
  return undefined;
};

export interface SonyMetadata {
  camera: null | string;
  capturedAt: Date | null;
  detectedProfile: ColorProfile | null;
}

const profileOf = (gamma: string): ColorProfile | null => {
  if (gamma.startsWith("s-log3")) {
    return "s-log3";
  }
  return gamma.startsWith("rec709") ? "normal" : null;
};

const toDate = (text: string): Date | null => {
  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? null : date;
};

export const parseSonyMetadata = (xml: string): SonyMetadata => {
  const find = (pattern: RegExp): string => pattern.exec(xml)?.[1] ?? "";
  return {
    camera: cameraName(
      find(/<Device [^>]*manufacturer="([^"]*)"/),
      find(/<Device [^>]*modelName="([^"]*)"/),
    ),
    capturedAt: toDate(find(/<CreationDate value="([^"]*)"/)),
    detectedProfile: profileOf(find(/name="CaptureGammaEquation" value="([^"]*)"/)),
  };
};

/** Undefined when the file was not written by a Sony camera. */
export const readSonyMetadata = async (file: FileHandle): Promise<SonyMetadata | undefined> => {
  const box = await findMetadataBox(file);
  if (!box) {
    return undefined;
  }
  const content = await readPart(file, box.position, Math.min(box.length, MAX_METADATA_LENGTH));
  const xml = content.toString("utf8");
  return xml.includes("<NonRealTimeMeta") ? parseSonyMetadata(xml) : undefined;
};
