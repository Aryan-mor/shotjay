import { createHash } from "node:crypto";
import type { FileHandle } from "node:fs/promises";
import { fingerprintSchema, type Fingerprint } from "@packages/db/files/file-schema";
import { readPart } from "../read-part";

const PART_LENGTH = 64 * 1024;

/** Made from the size, the beginning and the end, because reading hundreds of gigabytes takes hours. */
export const readFingerprint = async (file: FileHandle): Promise<Fingerprint> => {
  const { size } = await file.stat();
  const start = await readPart(file, 0, PART_LENGTH);
  const end = await readPart(file, Math.max(size - PART_LENGTH, 0), PART_LENGTH);
  const hash = createHash("sha256").update(`${size}:`).update(start).update(end);
  return fingerprintSchema.parse(hash.digest("hex"));
};
