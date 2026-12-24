import { z } from "zod";

export const fileIdSchema = z.uuid().brand<"FileId">();
export type FileId = z.infer<typeof fileIdSchema>;

export const mediaKindSchema = z.enum(["photo", "video"]);
export type MediaKind = z.infer<typeof mediaKindSchema>;

export const millisecondsSchema = z.number().int().nonnegative().brand<"Milliseconds">();
export type Milliseconds = z.infer<typeof millisecondsSchema>;

/** Frames per second as a fraction, because cameras use rates such as 60000/1001. */
export const frameRateSchema = z
  .string()
  .regex(/^[1-9]\d*\/[1-9]\d*$/)
  .brand<"FrameRate">();
export type FrameRate = z.infer<typeof frameRateSchema>;

/** Says which content a file has, wherever the file is. */
export const fingerprintSchema = z
  .string()
  .regex(/^[\da-f]{64}$/)
  .brand<"Fingerprint">();
export type Fingerprint = z.infer<typeof fingerprintSchema>;
