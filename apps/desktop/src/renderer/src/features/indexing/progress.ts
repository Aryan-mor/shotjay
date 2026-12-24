import type { CommandOutput } from "@packages/core/commands";

export type IndexingStatus = CommandOutput<"indexing.status">;

export const isWorking = ({ isPaused, problem, scanning, waiting }: IndexingStatus): boolean =>
  !problem && (scanning.length > 0 || (waiting > 0 && !isPaused));

/** For the button in the header. While a folder is searched, nobody knows yet how much there is. */
export const shortProgress = (status: IndexingStatus): string => {
  if (!isWorking(status)) {
    return "";
  }
  return status.waiting > 0 && !status.isPaused ? `${status.percent} %` : "…";
};

export const needsLook = ({ failed, problem }: IndexingStatus): boolean =>
  problem !== "" || failed > 0;

/** The state in one or two words. */
export const describeStatus = (status: IndexingStatus): string => {
  if (status.problem) {
    return "Stopped";
  }
  if (status.isPaused && status.waiting > 0) {
    return "Paused";
  }
  if (status.scanning.length > 0) {
    return "Looking for files";
  }
  return status.waiting > 0 ? "Indexing" : "Up to date";
};
