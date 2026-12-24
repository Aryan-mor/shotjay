import { z } from "zod";
import { mediaKindSchema } from "@packages/db/files/file-schema";

const foundFileSchema = z.object({
  /** Inside the scanned folder, with `/`. Empty for the scanned folder itself. */
  folder: z.string(),
  kind: mediaKindSchema,
  modifiedAt: z.date(),
  name: z.string().min(1),
  size: z.number().int().nonnegative(),
});
export type FoundFile = z.infer<typeof foundFileSchema>;

export const scanSchema = z.object({
  files: z.array(foundFileSchema),
  /** Files that are neither videos nor photos. */
  skippedFiles: z.number().int().nonnegative(),
  /** Folders that could not be opened. What they hold is unknown, not gone. */
  unreadableFolders: z.array(z.string()),
});
export type Scan = z.infer<typeof scanSchema>;
