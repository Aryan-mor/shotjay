import { VECTOR_LENGTH, vectorSchema, type PackedVector } from "@packages/db/moments/vector-schema";

/** Makes the length 1, so that a comparison only depends on the direction. */
export const normalize = (vector: Float32Array): Float32Array => {
  const length = Math.hypot(...vector);
  return vector.map((value) => value / length);
};

/** A plain loop: a wedding has millions of these comparisons. */
export const dot = (one: Float32Array, other: Float32Array): number => {
  let sum = 0;
  for (let index = 0; index < one.length; index += 1) {
    sum += (one[index] ?? 0) * (other[index] ?? 0);
  }
  return sum;
};

export const add = (one: Float32Array, other: Float32Array, factor = 1): Float32Array =>
  one.map((value, index) => value + factor * (other[index] ?? 0));

export const mean = (vectors: readonly Float32Array[]): Float32Array => {
  const sum = vectors.reduce((all, vector) => add(all, vector), new Float32Array(VECTOR_LENGTH));
  return sum.map((value) => value / vectors.length);
};

/** Half the size, and exact enough: no search result changes its place. */
export const pack = (vector: Float32Array): PackedVector =>
  vectorSchema.parse(new Uint8Array(new Float16Array(vector).buffer));

export const unpack = (packed: PackedVector): Float32Array =>
  // A copy, because the bytes can begin at an odd place.
  new Float32Array(new Float16Array(packed.slice().buffer));
