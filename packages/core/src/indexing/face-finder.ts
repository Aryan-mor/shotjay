import path from "node:path";
import { createFaceFinder } from "@packages/vision/faces/find-faces";
import { FACE_DETECTOR, FACE_RECOGNIZER } from "@packages/vision/model/model-files";

type Finder = ReturnType<typeof createFaceFinder>;

/** Opening the models takes a moment, so the process keeps them. */
const finders = new Map<string, Finder>();

export const finderOf = (model: string): Finder => {
  const finder =
    finders.get(model) ??
    createFaceFinder(
      {
        detector: path.join(model, FACE_DETECTOR.name),
        recognizer: path.join(model, FACE_RECOGNIZER.name),
      },
      process.platform === "win32" ? ["dml", "cpu"] : ["cpu"],
    );
  finders.set(model, finder);
  return finder;
};
