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

type Outputs = InferenceSession.OnnxValueMapType;

export type RunSession = (inputs: Record<string, Tensor>) => Promise<Outputs>;

/** Uses the first provider that works. When one fails later, the next one takes over. */
export const createSession = (
  file: string,
  providers: readonly [Provider, ...Provider[]],
  name?: string,
  check?: (outputs: Outputs) => void,
): RunSession => {
  let index = 0;
  let session: InferenceSession | undefined;
  let last: Promise<unknown> = Promise.resolve();

  const run: RunSession = async (inputs) => {
    const provider = providers[index] ?? providers[0];
    try {
      session ??= await open(file, provider);
      const outputs = await session.run(inputs);
      check?.(outputs);
      return outputs;
    } catch (error) {
      session = undefined;
      index = (index + 1) % providers.length;
      if (index === 0) {
        throw new ModelError(error, name);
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

const vectorsOf = ({ pooler_output: output }: Outputs): Float32Array => {
  if (output?.data instanceof Float32Array) {
    return output.data;
  }
  throw new Error("It gave no vectors.");
};

export type RunModel = (inputs: Record<string, Tensor>) => Promise<Float32Array>;

/** A session of the search model, which answers with one vector for each input. */
export const createModel = (
  file: string,
  providers: readonly [Provider, ...Provider[]],
): RunModel => {
  const run = createSession(file, providers, undefined, vectorsOf);
  return async (inputs) => vectorsOf(await run(inputs));
};
