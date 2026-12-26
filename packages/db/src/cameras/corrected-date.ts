import { sql } from "drizzle-orm";
import { files } from "../files/table";
import { cameraClocks } from "./table";

/** Empty when the file names no camera, the same as in the clocks. */
export const cameraOfFile = sql<string>`coalesce(${files.camera}, '')`;

const difference = sql<
  number | null
>`(select ${cameraClocks.difference} from ${cameraClocks} where ${cameraClocks.sourceId} = ${files.sourceId} and ${cameraClocks.camera} = ${cameraOfFile})`;

export const isDateCorrected = sql<boolean>`${difference} is not null`.mapWith(Boolean);

/** When the picture was really taken. The file keeps what its camera wrote. */
export const correctedDate =
  sql<Date | null>`${files.capturedAt} + coalesce(${difference}, 0)`.mapWith(files.capturedAt);
