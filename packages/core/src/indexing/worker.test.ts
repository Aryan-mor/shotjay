import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { createWorker, IDLE_LIMIT, type WorkerEvents } from "./worker";

const ECHO = { input: z.string(), name: "echo", output: z.string() };

interface Started {
  events: WorkerEvents;
  isStopped: boolean;
  /** Answers the oldest task that has no answer yet. */
  answer: () => void;
}

const fakeProcesses = () => {
  const started: Started[] = [];
  const worker = createWorker((events) => {
    const ids: number[] = [];
    const process: Started = {
      answer: () => {
        events.onMessage({ id: ids.shift(), ok: true, value: "done" });
      },
      events,
      isStopped: false,
    };
    started.push(process);
    return {
      send: ({ id }) => {
        ids.push(id);
      },
      stop: () => {
        process.isStopped = true;
      },
    };
  });
  return { started, worker };
};

describe("a process without work", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("is stopped after a while, and the next task starts a new one", async () => {
    const { started, worker } = fakeProcesses();
    const first = worker.ask(ECHO, "a");
    started[0]?.answer();
    await expect(first).resolves.toBe("done");

    vi.advanceTimersByTime(IDLE_LIMIT - 1);
    expect(started[0]?.isStopped).toBe(false);
    vi.advanceTimersByTime(1);
    expect(started[0]?.isStopped).toBe(true);

    const second = worker.ask(ECHO, "b");
    // The old process ends only now, which must not fail the task of the new one.
    started[0]?.events.onExit();
    started[1]?.answer();
    await expect(second).resolves.toBe("done");
  });

  it("is not stopped while a task is not answered", async () => {
    const { started, worker } = fakeProcesses();
    const first = worker.ask(ECHO, "a");
    const second = worker.ask(ECHO, "b");
    started[0]?.answer();
    vi.advanceTimersByTime(IDLE_LIMIT * 2);
    expect(started[0]?.isStopped).toBe(false);
    started[0]?.answer();
    await expect(Promise.all([first, second])).resolves.toEqual(["done", "done"]);
  });

  it("is not counted as a process that keeps stopping", async () => {
    const { started, worker } = fakeProcesses();
    for (let round = 0; round < 12; round += 1) {
      const task = worker.ask(ECHO, "a");
      started[round]?.answer();
      await task;
      vi.advanceTimersByTime(IDLE_LIMIT);
      started[round]?.events.onExit();
    }
    expect(started).toHaveLength(12);
  });
});

describe("a renewed worker", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("lets the old process end its work, and asks a new one after it", async () => {
    const { started, worker } = fakeProcesses();
    const first = worker.ask(ECHO, "a");
    worker.renew();
    expect(started[0]?.isStopped).toBe(false);
    started[0]?.answer();
    await expect(first).resolves.toBe("done");
    vi.advanceTimersByTime(0);
    expect(started[0]?.isStopped).toBe(true);

    const second = worker.ask(ECHO, "b");
    started[1]?.answer();
    await expect(second).resolves.toBe("done");
  });
});
