import { z } from "zod";

export const faceIdSchema = z.uuid().brand<"FaceId">();
export type FaceId = z.infer<typeof faceIdSchema>;

export const personIdSchema = z.uuid().brand<"PersonId">();
export type PersonId = z.infer<typeof personIdSchema>;

/** How many numbers SFace gives for one face. */
export const FACE_VECTOR_LENGTH = 128;

export const FACE_VECTOR_BYTES = FACE_VECTOR_LENGTH * Float32Array.BYTES_PER_ELEMENT;

export const faceVectorSchema = z
  .instanceof(Uint8Array)
  .refine(({ length }) => length === FACE_VECTOR_BYTES, "A face vector has the wrong length")
  .brand<"FaceVector">();
export type FaceVector = z.infer<typeof faceVectorSchema>;

const share = z.number();

/** Where a face is and how good it is. The box is in shares of the width and height of the picture. */
export const faceSchema = z.object({
  id: faceIdSchema,
  score: z.number(),
  sharpness: z.number().nonnegative(),
  /** The shorter side of the box, in pixels of the picture that was read. */
  side: z.number().nonnegative(),
  turn: z.number().nonnegative(),
  vector: faceVectorSchema,
  x: share,
  y: share,
  width: share,
  height: share,
});
export type NewFace = z.infer<typeof faceSchema>;
