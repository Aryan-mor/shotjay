import type { FileId } from "@packages/db/files/file-schema";
import {
  CONTENT_STEPS,
  stepFits,
  type ContentStep,
  type JobStep,
} from "@packages/db/jobs/job-schema";
import type { WorkItem } from "@packages/db/jobs/work-list";
import type { SourceId } from "@packages/db/sources/source-id";
import { MAX_TASKS } from "../indexing/task-limits";
import { bytesOf, costOf, IDENTIFY_COST } from "./costs";

/** Until this much work was done here, the measured costs count more than the speed so far. */
const TRUSTED_WORK = 60_000;

interface Work {
  file: WorkItem;
  step: ContentStep;
  /** Milliseconds for one of the tasks that run at the same time. */
  cost: number;
}

/** The later steps of every file that is not a copy. A small camera version makes them quicker. */
const listLaterWork = (files: readonly WorkItem[]): Work[] => {
  const copies = new Map<FileId, WorkItem[]>();
  for (const file of files) {
    if (file.copyOf && file.isHere) {
      copies.set(file.copyOf, [...(copies.get(file.copyOf) ?? []), file]);
    }
  }
  return files
    .filter(({ copyOf }) => copyOf === null)
    .flatMap((file) => {
      const places = [file, ...(copies.get(file.id) ?? [])];
      return CONTENT_STEPS.filter((step) => stepFits(step, file)).map((step) => ({
        cost: Math.min(...places.map((place) => costOf(step, place))),
        file,
        step,
      }));
    });
};

const sum = (values: readonly number[]): number => values.reduce((all, value) => all + value, 0);

/** How much slower or quicker this computer is than the one on which the costs were measured. */
const slowness = (work: readonly Work[], step: ContentStep): number => {
  const known = work.filter((item) => item.step === step && item.file[step]?.took);
  const expected = sum(known.map(({ cost }) => cost));
  const took = sum(known.map(({ file }) => file[step]?.took ?? 0));
  return (took + TRUSTED_WORK) / (expected + TRUSTED_WORK);
};

export interface SourceEstimate {
  /** In bytes, for the thumbnails. */
  space: number;
  time: number;
}

interface WorkToDo {
  filesToIdentify?: number;
  /** Those that can run now. */
  steps: readonly JobStep[];
}

/** Works out from the files themselves how long everything takes. */
export const estimateWork = (
  files: readonly WorkItem[],
  { filesToIdentify = 0, steps }: WorkToDo,
) => {
  const work = listLaterWork(files).filter(({ step }) => steps.includes(step));
  const factors: Record<ContentStep, number> = {
    embed: slowness(work, "embed"),
    faces: slowness(work, "faces"),
    measure: slowness(work, "measure"),
    speech: slowness(work, "speech"),
    split: slowness(work, "split"),
  };
  // Speech is heard one file at a time, and the other steps run next to each other.
  const timeFor = (items: readonly Work[]): number =>
    sum(
      items.map(({ cost, step }) => (cost * factors[step]) / (step === "speech" ? 1 : MAX_TASKS)),
    );

  const started = work.filter(({ file }) => file.isStarted);
  const left = started.filter(({ file, step }) => {
    // The other steps of a file get their jobs when it is split.
    const hasFailed = file.split?.state === "failed" || file[step]?.state === "failed";
    return file.isHere && file[step]?.state !== "done" && !hasFailed;
  });
  const identifyTime = (count: number): number => (count * IDENTIFY_COST) / MAX_TASKS;
  const timeLeft = timeFor(left) + identifyTime(filesToIdentify);
  const wholeTime = timeFor(started) + identifyTime(files.length + filesToIdentify);

  return {
    /** For a folder that the user did not start yet. */
    forSource: (sourceId: SourceId): SourceEstimate => {
      const own = work.filter(({ file }) => file.sourceId === sourceId && file.isHere);
      const places = own.filter(({ step }) => step === "split");
      return { space: sum(places.map(({ file }) => bytesOf(file))), time: timeFor(own) };
    },
    /** From 0 to 100. Reaches 100 only when nothing is left. */
    percent: wholeTime === 0 ? 0 : Math.floor((1 - timeLeft / wholeTime) * 100),
    timeLeft: Math.round(timeLeft),
  };
};
