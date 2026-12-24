import { z } from "zod";

/** How many numbers the search model gives for one picture or sentence. */
export const VECTOR_LENGTH = 768;

/** Each number is saved in two bytes. */
export const VECTOR_BYTES = VECTOR_LENGTH * Float16Array.BYTES_PER_ELEMENT;

/** What a picture shows, in the form that the search compares. */
export const vectorSchema = z
  .instanceof(Uint8Array)
  .refine(({ length }) => length === VECTOR_BYTES, "A vector has the wrong length")
  .brand<"PackedVector">();
export type PackedVector = z.infer<typeof vectorSchema>;
