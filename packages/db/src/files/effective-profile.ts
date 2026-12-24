import { and, eq, sql } from "drizzle-orm";
import { folderColors } from "../sources/table";
import type { ColorProfile } from "./color-profile";
import { files } from "./table";

/** Joins the choice for the folder of a file. */
export const ofFileFolder = and(
  eq(folderColors.sourceId, files.sourceId),
  eq(folderColors.folder, files.folder),
);

/**
 * The profile that counts. The mark of the camera wins over the choice for the folder, because one
 * camera can switch its profile between two clips. Null when nobody knows.
 */
export const effectiveProfile = sql<ColorProfile | null>`coalesce(${files.chosenProfile}, ${files.detectedProfile}, ${folderColors.profile})`;
