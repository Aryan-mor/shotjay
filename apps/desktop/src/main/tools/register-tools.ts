import { ipcMain } from "electron";
import { z } from "zod";
import {
  INSTALL_TOOL_CHANNEL,
  LOCAL_MODELS,
  PULL_MODEL_CHANNEL,
  READ_TOOLS_CHANNEL,
  TOOLS,
  type LocalModel,
  type ToolId,
  type ToolsState,
  type ToolWork,
} from "../../shared/tools";
import { installTool, readInstaller, readVersion } from "./install-tool";
import { pullModel, readLocalModels } from "./ollama";

const TOOL_IDS = Object.keys(TOOLS) as [ToolId, ...ToolId[]];
const toolSchema = z.enum(TOOL_IDS);
const modelSchema = z.enum(Object.keys(LOCAL_MODELS) as [LocalModel, ...LocalModel[]]);

interface ToolEvents {
  /** The programs of the app that use a tool have to find it. */
  onInstalled: () => void;
  onModel: (model: LocalModel) => Promise<void>;
}

/** Lets the user install what Shotjay needs, one after another. */
export const registerTools = ({ onInstalled, onModel }: ToolEvents): void => {
  let work: null | ToolWork = null;
  let problem = "";

  const read = async (): Promise<ToolsState> => {
    const [installer, models, tools] = await Promise.all([
      readInstaller(),
      readLocalModels(),
      Promise.all(TOOL_IDS.map(async (id) => ({ id, version: await readVersion(id) }))),
    ]);
    return { installer, models, problem, tools, work };
  };

  const start = (target: ToolWork["target"], action: () => Promise<void>): void => {
    if (work) {
      throw new Error("Wait until the other installation is done");
    }
    work = { part: null, target };
    problem = "";
    action()
      .catch((error: unknown) => {
        problem = error instanceof Error ? error.message : String(error);
      })
      .finally(() => {
        work = null;
      });
  };

  ipcMain.handle(READ_TOOLS_CHANNEL, read);
  ipcMain.handle(INSTALL_TOOL_CHANNEL, (_event, input: unknown) => {
    const id = toolSchema.parse(input);
    start(id, async () => {
      await installTool(id);
      onInstalled();
    });
    return read();
  });
  ipcMain.handle(PULL_MODEL_CHANNEL, (_event, input: unknown) => {
    const model = modelSchema.parse(input);
    start(model, async () => {
      await pullModel(model, (part) => {
        work = { part, target: model };
      });
      await onModel(model);
    });
    return read();
  });
};
