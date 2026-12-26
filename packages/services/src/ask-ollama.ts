import { z } from "zod";
import type { Question } from "./question";
import { readLines } from "./read-lines";

/** Its own address and not the one in the style of OpenAI, which cannot make the memory larger. */
const ADDRESS = "http://127.0.0.1:11434/api/chat";
const LEAST_CONTEXT = 8192;
const MOST_CONTEXT = 65_536;
const ANSWER_TOKENS = 8000;

const partSchema = z.object({
  error: z.string().optional(),
  message: z.object({ content: z.string() }).optional(),
});

/** Without enough room, Ollama forgets the beginning of the question and says nothing about it. */
const contextFor = (inputTokens: number): number => {
  const needed = inputTokens + ANSWER_TOKENS;
  if (needed > MOST_CONTEXT) {
    throw new Error("This question is too long for a model on this computer");
  }
  return Math.max(LEAST_CONTEXT, Math.ceil(needed / 1024) * 1024);
};

const toMessages = ({ rules, turns }: Question) => [
  { content: rules, role: "system" },
  ...turns.map(({ pictures = [], role, text }) => ({
    content: [...pictures.map(({ label }, index) => `Picture ${index + 1}: ${label}`), text].join(
      "\n",
    ),
    images: pictures.map(({ jpeg }) => jpeg),
    role,
  })),
];

interface OllamaAsk {
  inputTokens: number;
  model: string;
  question: Question;
  signal: AbortSignal;
}

export const askOllama = async ({
  inputTokens,
  model,
  question,
  signal,
}: OllamaAsk): Promise<string> => {
  const answer = await fetch(ADDRESS, {
    body: JSON.stringify({
      messages: toMessages(question),
      model,
      // eslint-disable-next-line @typescript-eslint/naming-convention -- the name that Ollama uses
      options: { num_ctx: contextFor(inputTokens) },
    }),
    method: "POST",
    signal,
  }).catch((error: unknown) => {
    signal.throwIfAborted();
    throw new Error("Ollama does not run on this computer. Open it first.", { cause: error });
  });
  let text = "";
  for await (const line of readLines(answer)) {
    const { error, message } = partSchema.parse(JSON.parse(line));
    if (error) {
      throw new Error(`Ollama says: ${error}`);
    }
    text += message?.content ?? "";
  }
  return text;
};
