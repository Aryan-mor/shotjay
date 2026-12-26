/** A face vector as it is saved, as numbers again. */
export const numbersOf = (vector: Uint8Array): Float32Array =>
  new Float32Array(vector.slice().buffer);
