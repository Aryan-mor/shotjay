import type { InferenceSession } from "onnxruntime-node";
import { SAMPLE_RATE, type ReadSound, type Span } from "./sound";

/** Silero VAD looks at this many new samples, and at a few from before. */
const WINDOW = 512;
const BEFORE = 64;
const STATE_SHAPE = [2, 1, 128] as const;
const WINDOWS_PER_READ = 1000;
/** From this on, a window counts as speech. */
const SPEAKS = 0.5;
/** A shorter pause does not end a part. */
const SHORT_PAUSE = 1;
const SHORTEST_PART = 0.25;
/** A longer part is cut, because detection hears no more. */
const LONGEST_PART = 30;
const ERRORS_ONLY = 3;

const addWindow = (parts: Span[], start: number): void => {
  const end = start + WINDOW / SAMPLE_RATE;
  const last = parts.at(-1);
  if (last && start - last.end < SHORT_PAUSE && end - last.start <= LONGEST_PART) {
    last.end = end;
  } else {
    parts.push({ end, start });
  }
};

/** Finds where someone speaks, so that music and noise are left out. */
export const createVoiceFinder = async (model: Uint8Array) => {
  const runtime = await import("onnxruntime-node");
  const session: InferenceSession = await runtime.InferenceSession.create(model, {
    logSeverityLevel: ERRORS_ONLY,
  });
  const rate = new runtime.Tensor("int64", BigInt64Array.of(BigInt(SAMPLE_RATE)), []);

  return async (read: ReadSound, samples: number): Promise<Span[]> => {
    const parts: Span[] = [];
    const input = new Float32Array(BEFORE + WINDOW);
    let state: unknown = new runtime.Tensor("float32", new Float32Array(256), STATE_SHAPE);
    for (let from = 0; from < samples; from += WINDOW * WINDOWS_PER_READ) {
      const sound = await read(from, Math.min(from + WINDOW * WINDOWS_PER_READ, samples));
      for (let at = 0; at + WINDOW <= sound.length; at += WINDOW) {
        input.copyWithin(0, WINDOW);
        input.set(sound.subarray(at, at + WINDOW), BEFORE);
        const { output, stateN } = await session.run({
          input: new runtime.Tensor("float32", input, [1, input.length]),
          sr: rate,
          state: state as InstanceType<typeof runtime.Tensor>,
        });
        state = stateN;
        if (Number(output?.data[0]) >= SPEAKS) {
          addWindow(parts, (from + at) / SAMPLE_RATE);
        }
      }
    }
    return parts.filter(({ end, start }) => end - start >= SHORTEST_PART);
  };
};
