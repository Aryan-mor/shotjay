import { z } from "zod";

/** The faces in one picture of a stretch, as the indexer process sends them. */
export const faceSampleSchema = z.object({
  at: z.number(),
  faces: z.array(
    z.object({
      height: z.number(),
      likeness: z.record(z.string(), z.number()),
      x: z.number(),
      y: z.number(),
    }),
  ),
});
