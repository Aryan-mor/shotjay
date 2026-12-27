import type { AnthropicLanguageModelOptions } from "@ai-sdk/anthropic";
import { streamText, type LanguageModelUsage, type ModelMessage } from "ai";
import { askOllama } from "./ask-ollama";
import { languageModel } from "./language-model";
import { priceOf, type Price } from "./prices";
import type { Answer, Question, Turn } from "./question";
import { askCommand } from "./run-command";
import type { Service } from "./service-schema";

const TIMEOUT_MS = 20 * 60 * 1000;
/** Enough for a long plan and the thoughts before it. */
const MOST_OUTPUT = 32_000;
/** With less than this, an answer would only be cut off. */
const LEAST_OUTPUT = 4000;
/** Both on the safe side: a token is mostly longer, and most pictures need less. */
const LETTERS_PER_TOKEN = 2.5;
const TOKENS_PER_PICTURE = 2500;

export interface Ask {
  /** What may still be spent, in dollars. */
  budget: number;
  model: string;
  question: Question;
  service: Service;
  signal: AbortSignal;
}

const inputTokens = ({ rules, turns }: Question): number =>
  turns.reduce(
    (sum, { pictures = [], text }) =>
      sum + text.length / LETTERS_PER_TOKEN + pictures.length * TOKENS_PER_PICTURE,
    rules.length / LETTERS_PER_TOKEN,
  );

/** How long the answer may get, so that it can never cost more than the rest of the budget. */
const outputLimit = ({ budget, question }: Ask, price: Price | undefined): number => {
  if (!price || price.output === 0) {
    return MOST_OUTPUT;
  }
  const affordable = (budget - inputTokens(question) * price.input) / price.output;
  if (affordable < LEAST_OUTPUT) {
    throw new Error("The next step could cost more than your limit for a film. Raise the limit.");
  }
  return Math.floor(Math.min(affordable, MOST_OUTPUT));
};

const toMessage = ({ pictures = [], role, text }: Turn): ModelMessage =>
  role === "assistant"
    ? { content: text, role }
    : {
        content: [
          ...pictures.flatMap(({ jpeg, label }) => [
            { text: label, type: "text" as const },
            { data: jpeg, mediaType: "image/jpeg", type: "file" as const },
          ]),
          { text, type: "text" as const },
        ],
        role,
      };

/** The ones that can pass a refused question on to another model of Anthropic. */
const WITH_FALLBACK = /^claude-(fable-5|opus-5|sonnet-5-[56])/;

const anthropicOptions = (model: string) =>
  (WITH_FALLBACK.test(model)
    ? { fallbacks: "default" }
    : {}) satisfies AnthropicLanguageModelOptions;

const CACHED = { anthropic: { cacheControl: { type: "ephemeral" } } } as const;

/** Gemini can leave its thoughts out of the output, but not out of the total. */
const outputTokens = ({ inputTokens: input, outputTokens: output, raw }: LanguageModelUsage) => {
  const total = raw?.total_tokens;
  return typeof total === "number" && output !== undefined && input !== undefined
    ? Math.max(output, total - input)
    : output;
};

const askService = async (ask: Ask): Promise<Answer> => {
  const { model, question, service } = ask;
  const price = await priceOf(service, model);
  const abortSignal = AbortSignal.any([ask.signal, AbortSignal.timeout(TIMEOUT_MS)]);
  let failure: unknown;
  // It streams, because Node gives up after five minutes without an answer.
  const result = streamText({
    abortSignal,
    maxOutputTokens: outputLimit(ask, price),
    maxRetries: 1,
    messages: question.turns.map(toMessage),
    model: languageModel(service, model),
    onError: ({ error }) => {
      failure = error;
    },
    providerOptions: { anthropic: anthropicOptions(model) },
    instructions: { content: question.rules, providerOptions: CACHED, role: "system" },
  });
  // The promises only say that nothing came. `onError` has the reason.
  const [text, reason, usage] = await Promise.all([
    result.text,
    result.finishReason,
    result.usage,
  ]).catch((error: unknown) => {
    abortSignal.throwIfAborted();
    throw failure ?? error;
  });
  abortSignal.throwIfAborted();
  if (failure !== undefined) {
    throw failure instanceof Error ? failure : new Error("The service failed.");
  }
  const cost = price
    ? (usage.inputTokens ?? inputTokens(question)) * price.input +
      (outputTokens(usage) ?? text.length / LETTERS_PER_TOKEN) * price.output
    : null;
  return { cost, text: reason === "content-filter" ? "" : text };
};

/** Asks one model. An answer that was paid for always comes back, even when it is of no use. */
export const askModel = async (ask: Ask): Promise<Answer> => {
  const { model, question, service } = ask;
  const signal = AbortSignal.any([ask.signal, AbortSignal.timeout(TIMEOUT_MS)]);
  if (service.kind === "command") {
    return { cost: null, text: await askCommand(service.command, question, signal) };
  }
  if (service.kind === "ollama") {
    const parts = { inputTokens: inputTokens(question), model, question, signal };
    return { cost: 0, text: await askOllama(parts) };
  }
  return askService(ask);
};
