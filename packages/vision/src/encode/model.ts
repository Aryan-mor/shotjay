import type { InferenceSession, Tensor } from "onnxruntime-node";

/** Something is wrong with the model or the computer, not with one picture. */
export class ModelError extends Error {
  constructor(cause: unknown, name = "search model") {
    const reason = cause instanceof Error ? cause.message : String(cause);
    super(`The ${name} could not be used. ${reason}`, { cause });
    this.name = "ModelError";
  }
}

/** The processor, or the graphics card through DirectML. */
export type Provider = "cpu" | "dml";

/** Errors only. The runtime also warns about things that are normal for this model. */
const LOG_LEVEL = 3;

/** Loaded when a model is first needed, because its native files are large. */
export const loadRuntime = () => import("onnxruntime-node");

const open = async (file: string, provider: Provider): Promise<InferenceSession> => {
  const runtime = await loadRuntime();
  return runtime.InferenceSession.create(file, {
    executionProviders: [provider],
    logSeverityLevel: LOG_LEVEL,
  });
};

const vectorsOf = async (
  session: InferenceSession,
  inputs: Record<string, Tensor>,
): Promise<Float32Array> => {
  const { pooler_output: output } = await session.run(inputs);
  if (output?.data instanceof Float32Array) {
    return output.data;
  }
  throw new Error("It gave no vectors.");
};

export type RunModel = (inputs: Record<string, Tensor>) => Promise<Float32Array>;

/** Uses the first provider that works. When one fails later, the next one takes over. */
export const createModel = (
  file: string,
  providers: readonly [Provider, ...Provider[]],
): RunModel => {
  let index = 0;
  let session: InferenceSession | undefined;
  let last: Promise<unknown> = Promise.resolve();

  const run: RunModel = async (inputs) => {
    const provider = providers[index] ?? providers[0];
    try {
      session ??= await open(file, provider);
      return await vectorsOf(session, inputs);
    } catch (error) {
      session = undefined;
      index = (index + 1) % providers.length;
      if (index === 0) {
        throw new ModelError(error);
      }
      return run(inputs);
    }
  };

  return (inputs) => {
    // One at a time: a session on DirectML cannot do two runs at once.
    const result = last.then(() => run(inputs));
    last = result.catch(() => undefined);
    return result;
  };
};
