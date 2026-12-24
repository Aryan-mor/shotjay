import { and, eq } from "drizzle-orm";
import { files } from "../files/table";
import { jobs } from "./table";

/** Joins the first step of a file, which every file has. */
export const ofIdentifying = and(eq(jobs.fileId, files.id), eq(jobs.step, "identify"));
