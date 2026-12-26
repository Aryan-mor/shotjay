import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { ToolId } from "../../shared/tools";
import { refreshToolPath } from "./tool-path";

const run = promisify(execFile);

const VERSION_LIMIT = 15_000;
const INSTALL_LIMIT = 30 * 60_000;

const VERSION_ARGUMENT: Record<ToolId, string> = {
  deno: "--version",
  ffmpeg: "-version",
  ollama: "--version",
  "yt-dlp": "--version",
};

const WINGET_IDS: Record<ToolId, string> = {
  deno: "DenoLand.Deno",
  ffmpeg: "Gyan.FFmpeg",
  ollama: "Ollama.Ollama",
  "yt-dlp": "yt-dlp.yt-dlp",
};

interface Installer {
  argsFor: (id: ToolId) => string[];
  program: string;
  title: string;
}

const WINGET: Installer = {
  argsFor: (id) => [
    ...["install", "--id", WINGET_IDS[id], "--exact", "--source", "winget", "--silent"],
    ...["--accept-package-agreements", "--accept-source-agreements", "--disable-interactivity"],
  ],
  program: "winget",
  title: "winget",
};
const HOMEBREW: Installer = {
  argsFor: (id) => ["install", id],
  program: "brew",
  title: "Homebrew",
};

const INSTALLERS: Partial<Record<NodeJS.Platform, Installer>> = {
  darwin: HOMEBREW,
  win32: WINGET,
};

const answers = async (program: string, argument: string): Promise<string | undefined> => {
  try {
    const { stdout } = await run(program, [argument], {
      timeout: VERSION_LIMIT,
      windowsHide: true,
    });
    return stdout;
  } catch {
    return undefined;
  }
};

const findInstaller = async (): Promise<Installer | undefined> => {
  const installer = INSTALLERS[process.platform];
  return installer && (await answers(installer.program, "--version")) ? installer : undefined;
};

export const readInstaller = async (): Promise<null | string> =>
  (await findInstaller())?.title ?? null;

/** Null when the tool is not on this computer. */
export const readVersion = async (id: ToolId): Promise<null | string> => {
  const said = await answers(id, VERSION_ARGUMENT[id]);
  if (said === undefined) {
    return null;
  }
  return /\d+(?:\.\d+)+/.exec(said)?.[0] ?? "installed";
};

/** Installs a tool from the official source of the system. */
export const installTool = async (id: ToolId): Promise<void> => {
  const installer = await findInstaller();
  if (!installer) {
    throw new Error(`Install ${id} yourself. This computer has no winget or Homebrew.`);
  }
  let failure: unknown;
  try {
    await run(installer.program, installer.argsFor(id), {
      timeout: INSTALL_LIMIT,
      windowsHide: true,
    });
  } catch (error) {
    // It also ends with a number when the tool was there already, so the tool itself decides.
    failure = error;
  }
  await refreshToolPath();
  if ((await readVersion(id)) === null) {
    throw new Error(`${installer.title} could not install ${id}.`, { cause: failure });
  }
};
