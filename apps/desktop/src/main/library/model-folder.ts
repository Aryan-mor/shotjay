import { app, net } from "electron";
import path from "node:path";
import type { Models } from "@packages/core/models/models";
import { SPEECH_MODEL } from "@packages/speech/model-files";
import { FACE_MODEL, SEARCH_MODEL, type Model } from "@packages/vision/model/model-files";
import { createModelStore, type ModelStore } from "@packages/vision/model/model-store";

/** Next to the libraries, because all of them use the same models. */
const openModelStore = (model: Model): ModelStore =>
  createModelStore({
    // This one follows the proxy settings of the system.
    fetch: (url, init) => net.fetch(url, init),
    folder: path.join(app.getPath("userData"), "models"),
    model,
  });

export const openModels = (): Models => ({
  faces: openModelStore(FACE_MODEL),
  search: openModelStore(SEARCH_MODEL),
  speech: openModelStore(SPEECH_MODEL),
});
