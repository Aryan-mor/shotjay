import { utilityProcess } from "electron";
import type { StartWorker } from "@packages/core/indexing/worker";
import workerPath from "../../indexer/index?modulePath";
import { IN_BACKGROUND } from "../../shared/worker";

const startWorker =
  (serviceName: string, args: string[]): StartWorker =>
  ({ onExit, onMessage }) => {
    const worker = utilityProcess.fork(workerPath, args, { serviceName });
    worker.on("message", onMessage);
    worker.once("exit", onExit);
    return {
      send: (request) => {
        worker.postMessage(request);
      },
      stop: () => {
        worker.kill();
      },
    };
  };

export const startIndexer = startWorker("Shotjay indexer", [IN_BACKGROUND]);

/** Only recognizes speech, which takes seconds at a time. */
export const startSpeaker = startWorker("Shotjay speech", [IN_BACKGROUND]);

/** Does the same tasks, but only those that a person waits for. */
export const startSearcher = startWorker("Shotjay search", []);
