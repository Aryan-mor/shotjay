import { contextBridge, ipcRenderer, webUtils } from "electron";
import { DATA_CHANGED_CHANNEL, RUN_COMMAND_CHANNEL } from "../shared/commands";
import {
  CHANGE_LIBRARY_CHANNEL,
  CHOOSE_FOOTAGE_CHANNEL,
  CHOOSE_PICTURE_CHANNEL,
  READ_LIBRARY_FOLDER_CHANNEL,
} from "../shared/library";
import { SET_THEME_CHANNEL, type WindowApi } from "../shared/window-api";

const api: WindowApi = {
  library: {
    change: () => ipcRenderer.invoke(CHANGE_LIBRARY_CHANNEL),
    chooseFootage: () => ipcRenderer.invoke(CHOOSE_FOOTAGE_CHANNEL),
    choosePicture: () => ipcRenderer.invoke(CHOOSE_PICTURE_CHANNEL),
    readFolder: () => ipcRenderer.invoke(READ_LIBRARY_FOLDER_CHANNEL),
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
  setTheme: async (theme) => {
    await ipcRenderer.invoke(SET_THEME_CHANNEL, theme);
  },
};

contextBridge.exposeInMainWorld("shotjay", api);
