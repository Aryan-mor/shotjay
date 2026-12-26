import type { ModelText } from "./model-card";

export const FACE_MODEL_TEXT: ModelText = {
  id: "faces",
  title: "Find people by their faces",
  reason: "Shotjay needs two face models",
  source: "github.com",
  after:
    "It then looks for faces in your videos and photos. For each face it saves a small picture, its place and numbers that describe it, only in the folder of this library. You can delete all of it in Settings.",
};
