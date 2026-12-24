import { z } from "zod";
import type { ColorProfile } from "@packages/db/files/color-profile";

/** One picture for each profile, as a `data:` address that the UI can show. */
export const colorSamplesSchema = z.object({
  "dji-flat": z.string(),
  normal: z.string(),
  "s-log3": z.string(),
}) satisfies z.ZodType<Record<ColorProfile, string>>;
export type ColorSamples = z.infer<typeof colorSamplesSchema>;
