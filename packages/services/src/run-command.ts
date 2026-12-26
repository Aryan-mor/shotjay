import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { Question } from "./question";

const LONGEST_ANSWER = 1_000_000;
const SHOWN_ERROR_LENGTH = 500;

/** Also ends what the program started, which would go on without it. */
const endTree = ({ pid }: ChildProcess): void => {
  if (pid === undefined) {
    return;
  }
  if (process.platform === "win32") {
    // Sync, so that it is done also when the app is quitting.
    spawnSync("taskkill", ["/pid", String(pid), "/T", "/F"], { windowsHide: true });
    return;
  }
  try {
    process.kill(-pid, "SIGKILL");
  } catch {
    // Already gone.
  }
};

interface Run {
  command: string;
  folder: string;
  /** Written to its standard input, and never a part of the command line. */
  input: string;
  signal: AbortSignal;
}

const runLine = ({ command, folder, input, signal }: Run): Promise<string> =>
  new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const child = spawn(command, {
      cwd: folder,
      // Its own group, so that the whole group can be ended. Windows uses taskkill instead.
      detached: process.platform !== "win32",
      shell: true,
      windowsHide: true,
    });
    let printed = "";
    let errors = "";
    child.stdout.setEncoding("utf8").on("data", (chunk: string) => {
      printed = (printed + chunk).slice(0, LONGEST_ANSWER);
    });
    child.stderr.setEncoding("utf8").on("data", (chunk: string) => {
      errors = (errors + chunk).slice(-SHOWN_ERROR_LENGTH);
    });
    // A program that does not read its input is fine, and how it ends tells the rest.
    child.stdin.on("error", () => undefined);
    child.stdin.end(input);
    const stop = (): void => {
      endTree(child);
    };
    signal.addEventListener("abort", stop, { once: true });
    child.on("error", reject);
    child.on("close", (code) => {
      signal.removeEventListener("abort", stop);
      if (signal.aborted) {
        reject(new Error("The command was stopped, or it took too long."));
      } else if (code === 0) {
        resolve(printed);
      } else {
        const said = (errors || printed.slice(-SHOWN_ERROR_LENGTH)).trim();
        reject(new Error(`The command failed. ${said || `Exit code ${String(code)}.`}`));
      }
    });
  });

const toText = ({ rules, turns }: Question, files: ReadonlyMap<string, string>): string =>
  [
    rules,
    ...turns.map(({ pictures = [], role, text }) =>
      [
        role === "assistant" ? "Your answer before:" : "",
        text,
        ...pictures.map(
          ({ jpeg, label }) => `Picture ${files.get(jpeg) ?? ""} in this folder: ${label}`,
        ),
      ]
        .filter(Boolean)
        .join("\n"),
    ),
    "Print only your answer.",
  ].join("\n\n");

/**
 * Runs a command line of the user in an empty folder with the pictures. It reads the question from
 * its standard input and prints the answer.
 */
export const askCommand = async (
  command: string,
  question: Question,
  signal: AbortSignal,
): Promise<string> => {
  const folder = await mkdtemp(path.join(tmpdir(), "shotjay-question-"));
  try {
    const pictures = question.turns.flatMap((turn) => turn.pictures ?? []);
    const files = new Map(
      pictures.map(({ jpeg }, index) => [jpeg, `picture-${String(index + 1)}.jpg`]),
    );
    for (const [jpeg, name] of files) {
      await writeFile(path.join(folder, name), jpeg, "base64");
    }
    return await runLine({ command, folder, input: toText(question, files), signal });
  } finally {
    // A program that was just ended can hold the folder for a moment.
    await rm(folder, { force: true, maxRetries: 10, recursive: true, retryDelay: 100 }).catch(
      () => undefined,
    );
  }
};
