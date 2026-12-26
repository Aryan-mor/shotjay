import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

const TIME_LIMIT = 60_000;
const MAX_OUTPUT = 64 * 1024 * 1024;

type Tool = "ffmpeg" | "ffprobe";

/** ffmpeg is not on this computer, so no file can be read. */
export class MissingToolError extends Error {
  constructor(tool: Tool) {
    super(`Shotjay needs ${tool}, which was not found on this computer. Install ffmpeg first.`);
    this.name = "MissingToolError";
  }
}

const hasField = <Field extends string>(
  value: unknown,
  field: Field,
): value is Record<Field, unknown> => typeof value === "object" && value !== null && field in value;

const lastLine = (output: unknown): string =>
  Buffer.isBuffer(output) ? (output.toString("utf8").trim().split("\n").at(-1) ?? "").trim() : "";

/** The tools begin their messages with the path, which the user already sees. */
const withoutPath = (message: string): string => message.replace(/^file:.*: /, "");

const isMissingTool = (error: unknown): boolean =>
  hasField(error, "code") && error.code === "ENOENT";

const tooSlow = (): Error => new Error("Reading this file took too long");

const damaged = (tool: Tool, reason: string, cause?: unknown): Error =>
  new Error(
    `This file could not be read. It may be damaged. ${tool} says: ${withoutPath(reason) || "nothing"}`,
    { cause },
  );

const explain = (tool: Tool, error: unknown): Error => {
  if (isMissingTool(error)) {
    return new MissingToolError(tool);
  }
  if (hasField(error, "killed") && error.killed === true) {
    return tooSlow();
  }
  return damaged(tool, hasField(error, "stderr") ? lastLine(error.stderr) : "", error);
};

interface RunOptions {
  /** Where the tool runs, for files that it can only find by their short name. */
  folder?: string;
  /** What the tool reads from its standard input. */
  input?: Buffer;
}

/** Runs ffmpeg or ffprobe and returns what it writes to its output. */
export const runTool = async (
  tool: Tool,
  args: readonly string[],
  { folder, input }: RunOptions = {},
): Promise<Buffer> => {
  try {
    const running = run(tool, args, {
      cwd: folder,
      encoding: "buffer",
      maxBuffer: MAX_OUTPUT,
      timeout: TIME_LIMIT,
      windowsHide: true,
    });
    // A tool that ends early does not read the rest. Its own message says why.
    running.child.stdin?.on("error", () => undefined).end(input);
    const { stdout } = await running;
    return stdout;
  } catch (error) {
    throw explain(tool, error);
  }
};

interface StreamOptions {
  folder: string;
  /** Called for each part of the output, in order. */
  onData: (part: Buffer) => void;
  /** Called for each line of messages. True if it was expected, so that it is not taken for an error. */
  onMessage: (line: string) => boolean;
}

/** Runs ffmpeg on a file of any length. It is only stopped when nothing comes out of it for a while. */
export const streamTool = (
  args: readonly string[],
  { folder, onData, onMessage }: StreamOptions,
): Promise<void> =>
  new Promise((resolve, reject) => {
    const child = spawn("ffmpeg", args, {
      cwd: folder,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });
    let isSilent = false;
    const watch = setTimeout(() => {
      isSilent = true;
      child.kill();
    }, TIME_LIMIT);
    let rest = "";
    let last = "";
    child.stdout.on("data", (part: Buffer) => {
      watch.refresh();
      onData(part);
    });
    child.stderr.setEncoding("utf8").on("data", (part: string) => {
      watch.refresh();
      const lines = (rest + part).split("\n");
      rest = lines.pop() ?? "";
      for (const line of lines) {
        const isExpected = onMessage(line);
        last = isExpected ? last : line.trim() || last;
      }
    });
    child.once("error", (error) => {
      clearTimeout(watch);
      reject(isMissingTool(error) ? new MissingToolError("ffmpeg") : error);
    });
    child.once("close", (code) => {
      clearTimeout(watch);
      if (code === 0) {
        resolve();
      } else {
        reject(isSilent ? tooSlow() : damaged("ffmpeg", last));
      }
    });
  });

/** A time in the form that ffmpeg takes. */
export const toSeconds = (milliseconds: number): string => (milliseconds / 1000).toFixed(3);

/** Without this prefix, ffmpeg can take a part of a path for a protocol. */
export const toolInput = (file: string): string => `file:${file}`;
