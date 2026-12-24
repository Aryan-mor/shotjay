import { z } from "zod";
import { colorProfileSchema } from "@packages/db/files/color-profile-schema";
import {
  fingerprintSchema,
  frameRateSchema,
  millisecondsSchema,
} from "@packages/db/files/file-schema";

const pixelsSchema = z.number().int().positive();

/** What the file itself says. Null when it does not say it. */
export const mediaDetailsSchema = z.object({
  camera: z.string().nullable(),
  capturedAt: z.date().nullable(),
  detectedProfile: colorProfileSchema.nullable(),
  duration: millisecondsSchema.nullable(),
  frameRate: frameRateSchema.nullable(),
  hasSound: z.boolean(),
  height: pixelsSchema,
  pixelFormat: z.string().nullable(),
  videoCodec: z.string().nullable(),
  width: pixelsSchema,
});
export type MediaDetails = z.infer<typeof mediaDetailsSchema>;

export const fileDetailsSchema = mediaDetailsSchema.extend({ fingerprint: fingerprintSchema });
export type FileDetails = z.infer<typeof fileDetailsSchema>;
