import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { splitPhoto } from "../split/split-photo";
import { makePhoto } from "../test-media";
import { readSquare, readSquares } from "./read-squares";

const SIDE = 8;

/** An EXIF block that only says: turn the picture a quarter to the right. */
const TURNED = Buffer.from(
  "ffe1002245786966000 04d4d002a00000008000101120003000000010006000000000000".replaceAll(" ", ""),
  "hex",
);

let folder: string;

beforeAll(async () => {
  folder = await mkdtemp(path.join(tmpdir(), "shotjay-squares-"));
});

afterAll(async () => {
  await rm(folder, { recursive: true });
});

const differenceOf = (one: Uint8Array, other: Uint8Array): number =>
  one.reduce((sum, value, at) => sum + Math.abs(value - (other[at] ?? 0)), 0) / one.length;

describe("readSquare", () => {
  it("sees a turned photo the way its thumbnail shows it", async () => {
    const plain = path.join(folder, "plain.jpg");
    const turned = path.join(folder, "turned.jpg");
    await makePhoto(plain);
    const bytes = await readFile(plain);
    await writeFile(turned, Buffer.concat([bytes.subarray(0, 2), TURNED, bytes.subarray(2)]));
    const { moments, pictureSet } = await splitPhoto(
      { file: turned, height: 320, width: 180 },
      { cache: folder, pictures: folder },
    );
    const thumbnail = path.join(folder, pictureSet, `${moments[0]?.start}.jpg`);

    const wanted = await readSquares([thumbnail], SIDE);

    expect(differenceOf(await readSquare(turned, SIDE), wanted)).toBeLessThan(8);
    expect(differenceOf(await readSquare(plain, SIDE), wanted)).toBeGreaterThan(30);
  });
});
