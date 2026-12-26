import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);

const REGISTRY_KEYS = [
  String.raw`HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\Environment`,
  String.raw`HKCU\Environment`,
];

/** Windows keeps names of other variables in the path, such as %USERPROFILE%. */
const expand = (value: string, env: NodeJS.ProcessEnv): string =>
  value.replaceAll(/%([^%]+)%/g, (all, name: string) => env[name] ?? all);

export const readRegistryPath = (output: string, env: NodeJS.ProcessEnv): string[] => {
  const value = /^\s*Path\s+REG_(?:EXPAND_)?SZ\s+(.*)$/im.exec(output)?.[1] ?? "";
  return expand(value.trim(), env).split(";").filter(Boolean);
};

const registryFolders = async (): Promise<string[]> => {
  const answers = await Promise.allSettled(
    REGISTRY_KEYS.map((key) => run("reg", ["query", key, "/v", "Path"], { windowsHide: true })),
  );
  return answers.flatMap((answer) =>
    answer.status === "fulfilled" ? readRegistryPath(answer.value.stdout, process.env) : [],
  );
};

const usualFolders = (env: NodeJS.ProcessEnv): string[] =>
  process.platform === "win32"
    ? [
        path.join(env.LOCALAPPDATA ?? "", "Microsoft", "WinGet", "Links"),
        path.join(env.LOCALAPPDATA ?? "", "Programs", "Ollama"),
      ]
    : ["/opt/homebrew/bin", "/usr/local/bin", path.join(env.HOME ?? "", ".local", "bin")];

export const joinFolders = (
  current: string,
  more: readonly string[],
  separator: string,
): string => {
  const folders = current.split(separator).filter(Boolean);
  const known = new Set(folders.map((folder) => folder.toLowerCase()));
  const added = more.filter((folder) => !known.has(folder.toLowerCase()));
  return [...folders, ...new Set(added)].join(separator);
};

/**
 * An app keeps the path that it was started with. This adds the folders of tools that were installed
 * since, and on a Mac the ones that only a terminal knows.
 */
export const refreshToolPath = async (): Promise<void> => {
  const registry = process.platform === "win32" ? await registryFolders() : [];
  process.env.PATH = joinFolders(
    process.env.PATH ?? "",
    [...registry, ...usualFolders(process.env)],
    path.delimiter,
  );
};
