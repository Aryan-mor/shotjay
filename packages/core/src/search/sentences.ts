import { mean, unpack } from "@packages/vision/vectors/vectors";
import { EMBED_TEXTS } from "../indexing/tasks";
import type { Worker } from "../indexing/worker";

export type Sentences = ReturnType<typeof createSentences>;

/** Turns sentences into vectors. The fixed ones are only worked out once. */
export const createSentences = (worker: Worker, model: string) => {
  const means = new Map<readonly string[], Promise<Float32Array>>();

  const encode = async (texts: readonly string[]): Promise<Float32Array[]> => {
    const vectors = await worker.ask(EMBED_TEXTS, { model, texts: [...texts] });
    return vectors.map(unpack);
  };

  return {
    encode: async (text: string): Promise<Float32Array> => mean(await encode([text])),
    /** The common meaning of a fixed list of sentences. */
    meanOf: (texts: readonly string[]): Promise<Float32Array> => {
      const known = means.get(texts);
      if (known) {
        return known;
      }
      const made = encode(texts).then(mean);
      means.set(texts, made);
      // After a problem, the next search tries again.
      made.catch(() => means.delete(texts));
      return made;
    },
  };
};
