import { contextBridge, ipcRenderer, webUtils } from "electron";
import {
  COPY_AGENT_SETUP_CHANNEL,
  READ_AGENTS_CHANNEL,
  RENEW_AGENT_KEY_CHANNEL,
  SHOW_PRIVATE_CHANNEL,
  TURN_AGENTS_OFF_CHANNEL,
  TURN_AGENTS_ON_CHANNEL,
} from "../shared/agents";
import { DATA_CHANGED_CHANNEL, RUN_COMMAND_CHANNEL } from "../shared/commands";
import {
  CHANGE_LIBRARY_CHANNEL,
  CHOOSE_FOOTAGE_CHANNEL,
  CHOOSE_PICTURE_CHANNEL,
  CHOOSE_SONG_CHANNEL,
  READ_LIBRARY_FOLDER_CHANNEL,
  SHOW_EXPORT_CHANNEL,
} from "../shared/library";
import {
  CHOOSE_SERVICES_CHANNEL,
  LIST_SERVICE_MODELS_CHANNEL,
  READ_SERVICES_CHANNEL,
  REMOVE_SERVICE_CHANNEL,
  SAVE_SERVICE_CHANNEL,
} from "../shared/services";
import { INSTALL_TOOL_CHANNEL, PULL_MODEL_CHANNEL, READ_TOOLS_CHANNEL } from "../shared/tools";
import { SET_THEME_CHANNEL, type WindowApi } from "../shared/window-api";

const api: WindowApi = {
  agents: {
    copySetup: (kind) => ipcRenderer.invoke(COPY_AGENT_SETUP_CHANNEL, kind),
    read: () => ipcRenderer.invoke(READ_AGENTS_CHANNEL),
    renewKey: () => ipcRenderer.invoke(RENEW_AGENT_KEY_CHANNEL),
    setShowsPrivate: (showsPrivate) => ipcRenderer.invoke(SHOW_PRIVATE_CHANNEL, showsPrivate),
    turnOff: () => ipcRenderer.invoke(TURN_AGENTS_OFF_CHANNEL),
    turnOn: () => ipcRenderer.invoke(TURN_AGENTS_ON_CHANNEL),
  },
  library: {
    change: () => ipcRenderer.invoke(CHANGE_LIBRARY_CHANNEL),
    chooseFootage: () => ipcRenderer.invoke(CHOOSE_FOOTAGE_CHANNEL),
    choosePicture: () => ipcRenderer.invoke(CHOOSE_PICTURE_CHANNEL),
    chooseSong: () => ipcRenderer.invoke(CHOOSE_SONG_CHANNEL),
    readFolder: () => ipcRenderer.invoke(READ_LIBRARY_FOLDER_CHANNEL),
    showExport: (file) => ipcRenderer.invoke(SHOW_EXPORT_CHANNEL, file),
  },
  onDataChanged: (onChange) => {
    const listener = (): void => {
      onChange();
    };
    ipcRenderer.on(DATA_CHANGED_CHANNEL, listener);
    return () => {
      ipcRenderer.off(DATA_CHANGED_CHANNEL, listener);
    };
  },
  pathOfFile: (file) => webUtils.getPathForFile(file),
  platform: process.platform,
  run: (name, input) => ipcRenderer.invoke(RUN_COMMAND_CHANNEL, name, input),
  services: {
    choose: (choices) => ipcRenderer.invoke(CHOOSE_SERVICES_CHANNEL, choices),
    listModels: (id) => ipcRenderer.invoke(LIST_SERVICE_MODELS_CHANNEL, id),
    read: () => ipcRenderer.invoke(READ_SERVICES_CHANNEL),
    remove: (id) => ipcRenderer.invoke(REMOVE_SERVICE_CHANNEL, id),
    save: (draft) => ipcRenderer.invoke(SAVE_SERVICE_CHANNEL, draft),
  },
  setTheme: async (theme) => {
    await ipcRenderer.invoke(SET_THEME_CHANNEL, theme);
  },
  tools: {
    install: (id) => ipcRenderer.invoke(INSTALL_TOOL_CHANNEL, id),
    pullModel: (model) => ipcRenderer.invoke(PULL_MODEL_CHANNEL, model),
    read: () => ipcRenderer.invoke(READ_TOOLS_CHANNEL),
  },
};

contextBridge.exposeInMainWorld("shotjay", api);
