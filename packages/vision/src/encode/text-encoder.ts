import { Tokenizer } from "@huggingface/tokenizers";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { TEXT_MODEL, TOKENIZER, TOKENIZER_CONFIG } from "../model/model-files";
import { createModel, loadRuntime, ModelError } from "./model";
import { splitVectors } from "./split-vectors";

/** The name that the model gives to its input. */
const INPUT = "input_ids";

/** The model was trained with sentences of exactly this length, filled up with zeros. */
const WORDS = 64;

const readJson = async (file: string): Promise<object> => {
  const content: unknown = JSON.parse(await readFile(file, "utf8"));
  if (typeof content !== "object" || content === null) {
    throw new Error("The word list is damaged.");
  }
  return content;
};

const openTokenizer = async (folder: string): Promise<Tokenizer> => {
  try {
    const [words, config] = await Promise.all(
      [TOKENIZER, TOKENIZER_CONFIG].map(({ name }) => readJson(path.join(folder, name))),
    );
    return new Tokenizer(words ?? {}, config ?? {});
  } catch (error) {
    throw new ModelError(error);
  }
};

export type TextEncoder = (texts: readonly string[]) => Promise<Float32Array[]>;

/** Turns sentences into vectors that can be compared with those of pictures. */
export const createTextEncoder = (folder: string): TextEncoder => {
  const run = createModel(path.join(folder, TEXT_MODEL.name), ["cpu"]);
  let tokenizer: Tokenizer | undefined;

  const encode = async (text: string): Promise<Float32Array[]> => {
    const { Tensor } = await loadRuntime();
    tokenizer ??= await openTokenizer(folder);
    const input = new BigInt64Array(WORDS);
    input.set(tokenizer.encode(text.toLowerCase()).ids.slice(0, WORDS).map(BigInt));
    return splitVectors(await run({ [INPUT]: new Tensor("int64", input, [1, WORDS]) }));
  };

  return async (texts) => {
    const vectors: Float32Array[] = [];
    // One by one, because in this small format the vector of a sentence depends on its neighbors.
    for (const text of texts) {
      vectors.push(...(await encode(text)));
    }
    return vectors;
  };
};
