import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { NO_SERVICES } from "@packages/services/service-schema";
import { createModelStore, type ModelStore } from "@packages/vision/model/model-store";
import { runCommand, type CommandInput, type CommandName, type CommandOutput } from "./commands";
import { runTask } from "./indexing/run-task";
import type { Request } from "./indexing/tasks";
import type { StartWorker } from "./indexing/worker";
import { openLibrary, type Library } from "./library/library";
import type { Models } from "./models/models";
import { runTestModel, TEST_MODEL_FILE, testFetch } from "./test-model";

const MIGRATIONS = path.resolve(import.meta.dirname, "../../db/migrations");

const WAIT_STEP = 10;
const WAIT_LIMIT = 15_000;

/** What a test can do to the worker. By default it does its tasks, inside the test process. */
interface WorkerControl {
  /** The worker ends when it gets a request for which this is true. */
  endsOn: (request: Request) => boolean;
  /** The answer to a request waits for this. */
  holds: (request: Request) => Promise<void>;
  /** The search model is there but cannot be used. */
  isModelBroken: boolean;
  starts: number;
}

const startTestWorker =
  (control: WorkerControl): StartWorker =>
  ({ onExit, onMessage }) => {
    control.starts += 1;
    let isRunning = true;
    const end = (): void => {
      if (isRunning) {
        isRunning = false;
        onExit();
      }
    };
    return {
      send: (request) => {
        // The answer of a process never comes back at once.
        setImmediate(() => {
          if (control.endsOn(request)) {
            end();
          }
          void (runTestModel(request, control.isModelBroken) ?? runTask(request)).then(
            async (reply) => {
              await control.holds(request);
              if (isRunning) {
                onMessage(reply);
              }
            },
          );
        });
      },
      stop: end,
    };
  };

const createTestModel = async (
  folder: string,
  isReady: boolean,
  name: string,
): Promise<ModelStore> => {
  const spec = { files: [TEST_MODEL_FILE], folder: name, name };
  const create = () => createModelStore({ fetch: testFetch, folder, model: spec });
  const model = create();
  if (!isReady) {
    return model;
  }
  await mkdir(model.folder, { recursive: true });
  await writeFile(path.join(model.folder, TEST_MODEL_FILE.name), TEST_MODEL_FILE.content);
  return create();
};

/** A library and a folder for footage, both in a temporary folder. */
export const createTestLibrary = async ({
  hasFaces = false,
  hasModel = true,
  hasSpeech = false,
  services = NO_SERVICES,
} = {}) => {
  const root = await mkdtemp(path.join(tmpdir(), "shotjay-core-"));
  const footage = path.join(root, "footage");
  await mkdir(footage);
  const models: Models = {
    faces: await createTestModel(path.join(root, "models"), hasFaces, "faces"),
    search: await createTestModel(path.join(root, "models"), hasModel, "search"),
    speech: await createTestModel(path.join(root, "models"), hasSpeech, "speech"),
  };
  const control: WorkerControl = {
    endsOn: () => false,
    holds: () => Promise.resolve(),
    isModelBroken: false,
    starts: 0,
  };
  const searchControl: WorkerControl = { ...control };
  const speakerControl: WorkerControl = { ...control };

  const open = (): Library =>
    openLibrary({
      folder: path.join(root, "library"),
      migrations: MIGRATIONS,
      models,
      onChange: () => undefined,
      services: { read: () => Promise.resolve(services) },
      startIndexer: startTestWorker(control),
      startSearcher: startTestWorker(searchControl),
      startSpeaker: startTestWorker(speakerControl),
      speechWasm: "not used in tests",
    });
  let library = open();

  const run = async <Name extends CommandName>(
    name: Name,
    input: CommandInput<Name>,
  ): Promise<CommandOutput<Name>> => {
    const result = await runCommand(library, name, input);
    if (!result.ok) {
      throw new Error(result.problem);
    }
    return result.value as CommandOutput<Name>;
  };

  return {
    /** What a caller that is not `run` works with. */
    context: (): Library => library,
    breakModel: (): void => {
      control.isModelBroken = true;
      searchControl.isModelBroken = true;
    },
    control,
    dispose: async (): Promise<void> => {
      library.close();
      // A tool that was still running keeps its folder open for a moment.
      await rm(root, { maxRetries: 10, recursive: true, retryDelay: 200 });
    },
    footage,
    speakerControl,
    reopen: (): void => {
      library.close();
      library = open();
    },
    root,
    run,
    /** Waits until the queue has nothing left that it can do. */
    settle: async (): Promise<void> => {
      const end = Date.now() + WAIT_LIMIT;
      while (Date.now() < end) {
        const { isPaused, problem, running, scanning, waiting } = await run("indexing.status", {});
        const isDone = scanning.length === 0 && (isPaused || waiting === 0);
        if (running === 0 && (isDone || problem !== "")) {
          return;
        }
        await new Promise((resolve) => {
          setTimeout(resolve, WAIT_STEP);
        });
      }
      throw new Error("The queue did not come to an end");
    },
  };
};

export type TestLibrary = Awaited<ReturnType<typeof createTestLibrary>>;
