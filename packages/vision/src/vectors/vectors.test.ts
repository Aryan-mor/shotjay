import { describe, expect, it } from "vitest";
import { VECTOR_BYTES, VECTOR_LENGTH, vectorSchema } from "@packages/db/moments/vector-schema";
import { dot, mean, normalize, pack, unpack } from "./vectors";

const vector = (seed: number): Float32Array =>
  normalize(Float32Array.from({ length: VECTOR_LENGTH }, (_, index) => Math.sin(index * seed)));

describe("vectors", () => {
  it("keep their direction when they are saved", () => {
    const packed = pack(vector(3));
    expect(packed).toHaveLength(VECTOR_BYTES);
    expect(dot(unpack(packed), vector(3))).toBeCloseTo(1, 4);
  });

  it("can be read from any place in a larger buffer", () => {
    const buffer = new Uint8Array(VECTOR_BYTES + 1);
    buffer.set(pack(vector(3)), 1);
    const moved = vectorSchema.parse(buffer.subarray(1));
    expect(dot(unpack(moved), vector(3))).toBeCloseTo(1, 4);
  });

  it("of the wrong length are not accepted", () => {
    expect(() => vectorSchema.parse(new Uint8Array(3))).toThrow("wrong length");
  });

  it("have a mean between them", () => {
    const middle = normalize(mean([vector(2), vector(3)]));
    expect(dot(middle, vector(2))).toBeCloseTo(dot(middle, vector(3)), 5);
  });
});
