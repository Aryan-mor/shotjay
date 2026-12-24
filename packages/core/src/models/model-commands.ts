import { z } from "zod";
import { defineCommand } from "../define-command";
import { modelIdSchema } from "./models";

const input = z.object({ model: modelIdSchema });

export const MODEL_COMMANDS = {
  "model.cancel": defineCommand({
    agents: false,
    description: "Stop the download of a model. What was loaded so far is kept.",
    effect: "write",
    input,
    run: ({ models }, { model }) => {
      models[model].cancel();
    },
  }),
  "model.download": defineCommand({
    agents: false,
    description: "Download a model, which stays on this computer.",
    effect: "write",
    input,
    run: ({ models }, { model }) => {
      models[model].download();
    },
  }),
  "model.state": defineCommand({
    agents: true,
    description:
      "Say whether a model is on this computer. Without the search model, only names of files, folders and cameras can be searched.",
    effect: "read",
    input,
    run: ({ models }, { model }) => models[model].state(),
  }),
};
