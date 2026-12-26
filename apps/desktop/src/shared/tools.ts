export const INSTALL_TOOL_CHANNEL = "tools:install";
export const PULL_MODEL_CHANNEL = "tools:pull-model";
export const READ_TOOLS_CHANNEL = "tools:read";

/** Free programs of others that Shotjay starts. */
export const TOOLS = {
  "yt-dlp": {
    title: "yt-dlp",
    use: "Finds and downloads songs from YouTube.",
  },
  deno: {
    title: "Deno",
    use: "Helps yt-dlp with YouTube. Not needed when Node.js is installed.",
  },
  ffmpeg: {
    title: "ffmpeg",
    use: "Reads all videos and makes the films. Shotjay cannot work without it.",
  },
  ollama: {
    title: "Ollama",
    use: "Runs language models on this computer, without costs and without the internet.",
  },
} as const;
export type ToolId = keyof typeof TOOLS;

/** Models for Ollama that can read pictures, with the size of the download in GB. */
export const LOCAL_MODELS = {
  "qwen3-vl:4b-instruct": { gigabytes: 3.3, title: "Qwen3-VL 4B, for 6 GB of graphics memory" },
  "qwen3-vl:8b-instruct": { gigabytes: 6.2, title: "Qwen3-VL 8B, for 8 GB or more" },
} as const;
export type LocalModel = keyof typeof LOCAL_MODELS;

export interface ToolWork {
  /** From 0 to 1. Null when nobody knows how far it is. */
  part: null | number;
  /** The tool or model that is being installed. */
  target: LocalModel | ToolId;
}

export interface ToolsState {
  /** The program that installs the others: winget or Homebrew. Null when there is none. */
  installer: null | string;
  models: LocalModel[];
  problem: string;
  tools: { id: ToolId; version: null | string }[];
  work: null | ToolWork;
}

export interface ToolsApi {
  /** Returns at once. `read` tells how far it is. */
  install: (id: ToolId) => Promise<ToolsState>;
  pullModel: (model: LocalModel) => Promise<ToolsState>;
  read: () => Promise<ToolsState>;
}
