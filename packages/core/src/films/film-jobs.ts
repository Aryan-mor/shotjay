import type { Database } from "@packages/db/database";
import type { FilmId } from "@packages/db/films/film-schema";
import { stopWorkingFilms, updateFilm } from "@packages/db/films/query";
import { toProblem } from "../problem";

const INTERRUPTED = "Shotjay was closed while it worked on this film. Start it again.";

const STOPPED = "Stopped";

export interface FilmWork {
  /** Throws when the user stopped the film. */
  check: () => void;
  /** From 0 to 1. */
  report: (part: number) => void;
  /** Ends what is waited for, when the user stops the film. */
  signal: AbortSignal;
  /** Says what comes next, in words for the user. */
  step: (name: string) => void;
}

/** Work on films takes minutes, so it goes on by itself and its state is saved. */
export const createFilmJobs = (db: Database, onChange: () => void) => {
  const running = new Map<FilmId, AbortController>();
  let isClosed = false;

  const save = (id: FilmId, change: Parameters<typeof updateFilm>[2]): void => {
    if (!isClosed) {
      updateFilm(db, id, change);
      onChange();
    }
  };

  stopWorkingFilms(db, INTERRUPTED);

  const run = async (id: FilmId, work: (tools: FilmWork) => Promise<void>): Promise<void> => {
    const job = new AbortController();
    running.set(id, job);
    save(id, { problem: "", progress: 0, state: "working", step: "" });
    const check = (): void => {
      job.signal.throwIfAborted();
    };
    try {
      await work({
        check,
        report: (progress) => {
          save(id, { progress });
        },
        signal: job.signal,
        step: (step) => {
          check();
          save(id, { progress: 0, step });
        },
      });
      save(id, { progress: 1, state: "ready", step: "" });
    } catch (error) {
      const problem = job.signal.aborted ? STOPPED : toProblem(error).problem;
      save(id, { problem, state: "failed", step: "" });
    } finally {
      running.delete(id);
    }
  };

  return {
    close: (): void => {
      isClosed = true;
      for (const job of running.values()) {
        job.abort();
      }
    },
    isWorking: (id: FilmId): boolean => running.has(id),
    /** Returns at once. How far it is, is saved with the film. */
    start: (id: FilmId, work: (tools: FilmWork) => Promise<void>): void => {
      if (running.has(id)) {
        throw new Error("Shotjay is still working on this film");
      }
      void run(id, work);
    },
    stop: (id: FilmId): void => {
      running.get(id)?.abort();
    },
  };
};

export type FilmJobs = ReturnType<typeof createFilmJobs>;
