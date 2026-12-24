import { constants, setPriority } from "node:os";
import { runTask } from "@packages/core/indexing/run-task";
import { IN_BACKGROUND } from "../shared/worker";

if (process.argv.includes(IN_BACKGROUND)) {
  // ffmpeg gets the same priority from this process.
  setPriority(constants.priority.PRIORITY_BELOW_NORMAL);
}

/** Runs in a process of its own, so that reading files never makes the window wait. */
process.parentPort.on("message", ({ data }) => {
  void runTask(data).then((reply) => {
    process.parentPort.postMessage(reply);
  });
});
