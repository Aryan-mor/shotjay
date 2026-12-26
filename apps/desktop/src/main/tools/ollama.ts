import { spawn } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import { z } from "zod";
import { readLines } from "@packages/services/read-lines";
import { LOCAL_MODELS, type LocalModel } from "../../shared/tools";

const ADDRESS = "http://127.0.0.1:11434";
const ANSWER_LIMIT = 2000;
const START_TRIES = 20;
const START_PAUSE = 500;

const tagsSchema = z.object({ models: z.array(z.object({ name: z.string() })) });

/** Undefined when Ollama does not run. */
const readNames = async (): Promise<string[] | undefined> => {
  try {
    const answer = await fetch(`${ADDRESS}/api/tags`, {
      signal: AbortSignal.timeout(ANSWER_LIMIT),
    });
    return tagsSchema.parse(await answer.json()).models.map(({ name }) => name);
  } catch {
    return undefined;
  }
};

export const readLocalModels = async (): Promise<LocalModel[]> => {
  const names = await readNames();
  return Object.keys(LOCAL_MODELS).filter((name): name is LocalModel => !!names?.includes(name));
};

/** Ollama goes on without Shotjay, as it does when the user starts it. */
const startOllama = async (): Promise<void> => {
  if (await readNames()) {
    return;
  }
  const child = spawn("ollama", ["serve"], { detached: true, stdio: "ignore", windowsHide: true });
  child.on("error", () => undefined);
  child.unref();
  for (let tries = 0; tries < START_TRIES; tries += 1) {
    await wait(START_PAUSE);
    if (await readNames()) {
      return;
    }
  }
  throw new Error("Ollama does not start. Open it yourself and try again.");
};

const progressSchema = z.object({
  completed: z.number().optional(),
  error: z.string().optional(),
  status: z.string().optional(),
  total: z.number().optional(),
});

export const pullModel = async (
  model: LocalModel,
  report: (part: null | number) => void,
): Promise<void> => {
  await startOllama();
  const answer = await fetch(`${ADDRESS}/api/pull`, {
    body: JSON.stringify({ model }),
    method: "POST",
  });
  let isDone = false;
  for await (const line of readLines(answer)) {
    const { completed, error, status, total } = progressSchema.parse(JSON.parse(line));
    if (error) {
      throw new Error(`Ollama says: ${error}`);
    }
    isDone = status === "success";
    report(total ? (completed ?? 0) / total : null);
  }
  if (!isDone) {
    throw new Error("The download stopped before its end. Try again, and it goes on from there.");
  }
};
