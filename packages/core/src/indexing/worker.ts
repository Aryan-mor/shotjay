import type { z } from "zod";
import { replySchema, type Reply, type Request, type Task } from "./tasks";

/** A running process that does tasks. */
export interface WorkerLink {
  send: (request: Request) => void;
  stop: () => void;
}

export interface WorkerEvents {
  onExit: () => void;
  onMessage: (message: unknown) => void;
}

/** Given by the app, so that the core does not depend on Electron. */
export type StartWorker = (events: WorkerEvents) => WorkerLink;

/** The process ended in the middle of a task. */
export class WorkerStoppedError extends Error {
  constructor() {
    super("The indexer stopped while it was reading this file");
    this.name = "WorkerStoppedError";
  }
}

/** Something is wrong with the computer or the app, not with one file. */
export class WorkerBlockedError extends Error {
  override name = "WorkerBlockedError";
}

/** The process ended again and again, so it is not started any more. */
export class WorkerGivenUpError extends WorkerBlockedError {}

/** The model that the task needs does not work. Everything else can go on. */
export class WorkerModelError extends Error {
  override name = "WorkerModelError";
}

const toError = ({ blocks, problem }: Extract<Reply, { ok: false }>): Error => {
  if (blocks === "everything") {
    return new WorkerBlockedError(problem);
  }
  return blocks === "model" ? new WorkerModelError(problem) : new Error(problem);
};

const MAX_EXITS_IN_ROW = 10;

/** A process without work is ended after this long, because it keeps its models in memory. */
export const IDLE_LIMIT = 5 * 60_000;

interface Waiting {
  reject: (error: Error) => void;
  resolve: (reply: Reply) => void;
}

export type Worker = ReturnType<typeof createWorker>;

/** Starts the process when it is needed, and again after it ended. */
export const createWorker = (start: StartWorker) => {
  const waiting = new Map<number, Waiting>();
  let link: undefined | WorkerLink;
  let lastId = 0;
  let exitsInRow = 0;
  let isOld = false;
  let idle: ReturnType<typeof setTimeout> | undefined;

  /** Forgotten before it is stopped, so that this end counts neither as a crash nor as a lost task. */
  const endIdle = (): void => {
    const ended = link;
    link = undefined;
    isOld = false;
    ended?.stop();
  };

  const onMessage = (message: unknown): void => {
    const reply = replySchema.parse(message);
    exitsInRow = 0;
    waiting.get(reply.id)?.resolve(reply);
    waiting.delete(reply.id);
    if (waiting.size === 0) {
      clearTimeout(idle);
      idle = setTimeout(endIdle, isOld ? 0 : IDLE_LIMIT);
    }
  };

  const onExit = (): void => {
    clearTimeout(idle);
    link = undefined;
    exitsInRow += 1;
    const stopped = [...waiting.values()];
    waiting.clear();
    for (const { reject } of stopped) {
      reject(new WorkerStoppedError());
    }
  };

  const startLink = (): WorkerLink => {
    const started: WorkerLink = start({
      // A process that was ended for being idle may only be gone after the next one started.
      onExit: () => {
        if (link === started) {
          onExit();
        }
      },
      onMessage,
    });
    return started;
  };

  const send = (name: string, input: unknown): Promise<Reply> =>
    new Promise((resolve, reject) => {
      clearTimeout(idle);
      lastId += 1;
      waiting.set(lastId, { reject, resolve });
      link ??= startLink();
      link.send({ id: lastId, input, name });
    });

  return {
    ask: async <Input extends z.ZodType, Output extends z.ZodType>(
      task: Task<Input, Output>,
      input: z.input<Input>,
    ): Promise<z.output<Output>> => {
      if (exitsInRow >= MAX_EXITS_IN_ROW) {
        throw new WorkerGivenUpError("The indexer keeps stopping. Restart the app and try again.");
      }
      const reply = await send(task.name, input);
      if (reply.ok) {
        return task.output.parse(reply.value);
      }
      throw toError(reply);
    },
    /** Forgets earlier problems, because the user wants to try again. */
    forgive: (): void => {
      exitsInRow = 0;
    },
    /** Takes a new process as soon as this one has no work, because only that one finds new tools. */
    renew: (): void => {
      exitsInRow = 0;
      isOld = waiting.size > 0;
      if (!isOld) {
        clearTimeout(idle);
        endIdle();
      }
    },
    stop: (): void => {
      clearTimeout(idle);
      link?.stop();
    },
  };
};
