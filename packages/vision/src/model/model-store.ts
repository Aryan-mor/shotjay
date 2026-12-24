import { mkdirSync, statSync } from "node:fs";
import { rm } from "node:fs/promises";
import path from "node:path";
import { downloadFile, isExpected, type Fetch } from "./download-file";
import { SEARCH_MODEL, type Model, type ModelFile } from "./model-files";

interface StoreParts {
  fetch: Fetch;
  /** Where all models are kept. Every library on this computer uses them. */
  folder: string;
  /** Other models than the real ones are for tests. */
  model?: Model;
}

/** Broken: it is here, but it does not work. */
export type ModelStatus = "broken" | "downloading" | "missing" | "ready";

export type ModelStore = ReturnType<typeof createModelStore>;

const sizeOf = (file: string): number => statSync(file, { throwIfNoEntry: false })?.size ?? 0;

const sum = (values: readonly number[]): number => values.reduce((all, value) => all + value, 0);

/** Keeps a model on this computer. It is only downloaded when the user asks for it. */
export const createModelStore = ({ fetch, folder: parent, model = SEARCH_MODEL }: StoreParts) => {
  const { name } = model;
  let { files } = model;
  const folder = path.join(parent, model.folder);
  const listeners = new Set<() => void>();
  let running: AbortController | undefined;
  let problem = "";

  const placeOf = ({ name }: ModelFile): string => path.join(folder, name);
  const isHere = (file: ModelFile): boolean => sizeOf(placeOf(file)) === file.size;
  let isBroken = false;

  /** Finished files, and the parts of the others. */
  const receivedSoFar = () =>
    new Map(
      files.map((file) => [
        file.name,
        isHere(file) ? file.size : Math.min(sizeOf(`${placeOf(file)}.part`), file.size),
      ]),
    );
  let received = receivedSoFar();
  let isReady = files.every(isHere);
  const totalSize = (): number => sum(files.map((file) => file.size));
  const percent = (): number => Math.floor((sum([...received.values()]) / totalSize()) * 100);

  const tell = (): void => {
    for (const listener of listeners) {
      listener();
    }
  };

  const removeDamaged = async (): Promise<void> => {
    for (const file of files.filter(isHere)) {
      if (!(await isExpected(placeOf(file), file))) {
        await rm(placeOf(file));
        received.set(file.name, 0);
      }
    }
  };

  const load = async (signal: AbortSignal): Promise<void> => {
    mkdirSync(folder, { recursive: true });
    for (const file of files.filter((one) => !isHere(one))) {
      const onProgress = (bytes: number): void => {
        // A stopped download may still report, after the choice of files changed.
        if (signal.aborted) {
          return;
        }
        const before = percent();
        received.set(file.name, bytes);
        if (percent() !== before) {
          tell();
        }
      };
      await downloadFile({ fetch, file, onProgress, signal, target: placeOf(file) });
    }
  };

  const run = async (control: AbortController): Promise<void> => {
    try {
      if (isBroken) {
        await removeDamaged();
      }
      await load(control.signal);
      control.signal.throwIfAborted();
      isReady = files.every(isHere);
      isBroken = false;
    } catch (error) {
      problem = control.signal.aborted
        ? ""
        : `The ${name} could not be downloaded. ${error instanceof Error ? error.message : String(error)}`;
    } finally {
      running = undefined;
      tell();
    }
  };

  const status = (): ModelStatus => {
    if (running) {
      return "downloading";
    }
    if (isBroken) {
      return "broken";
    }
    return isReady ? "ready" : "missing";
  };

  return {
    /** Says which files are needed, for a model that has a choice. A running download stops. */
    choose: (chosen: readonly string[]): void => {
      const next = model.select?.(chosen);
      const isSame =
        !next ||
        (next.length === files.length && next.every((file, at) => file.name === files[at]?.name));
      if (isSame) {
        return;
      }
      running?.abort();
      files = next;
      received = receivedSoFar();
      isReady = files.every(isHere);
      tell();
    },
    /** Keeps what was downloaded so far. */
    cancel: (): void => {
      running?.abort();
    },
    /** Returns at once. The state tells how far it is. Damaged files are loaded again. */
    download: (): void => {
      if (running || (isReady && !isBroken)) {
        return;
      }
      problem = "";
      running = new AbortController();
      void run(running);
      tell();
    },
    folder,
    /** Runs the listener after each change, until the returned function is called. */
    listen: (listener: () => void): (() => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    /** The model does not work. It is not used again until the user asks for it. */
    reject: (reason: string): void => {
      if (!running) {
        isBroken = true;
        problem = reason;
        tell();
      }
    },
    state: () => ({
      percent: percent(),
      problem,
      /** What a download still has to load. */
      remaining: totalSize() - sum([...received.values()]),
      size: totalSize(),
      status: status(),
    }),
  };
};
