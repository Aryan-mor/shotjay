import { z } from "zod";
import type { JobStep } from "@packages/db/jobs/job-schema";
import type { ModelStore } from "@packages/vision/model/model-store";

/** Everything that is downloaded and can be missing or broken on its own. */
export const MODEL_IDS = ["faces", "search", "speech"] as const;
export const modelIdSchema = z.enum(MODEL_IDS);
export type ModelId = z.infer<typeof modelIdSchema>;

export type Models = Record<ModelId, ModelStore>;

/** The steps that wait for a model. All others can always run. */
export const STEP_MODELS: Partial<Record<JobStep, ModelId>> = {
  embed: "search",
  faces: "faces",
  speech: "speech",
};
