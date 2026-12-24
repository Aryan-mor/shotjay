import { VECTOR_LENGTH } from "@packages/db/moments/vector-schema";
import { normalize } from "../vectors/vectors";

/** The model writes the vectors of all its inputs one after the other. */
export const splitVectors = (output: Float32Array): Float32Array[] =>
  Array.from({ length: output.length / VECTOR_LENGTH }, (_, index) =>
    normalize(output.subarray(index * VECTOR_LENGTH, (index + 1) * VECTOR_LENGTH)),
  );
