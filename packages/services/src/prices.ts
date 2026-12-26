import { z } from "zod";
import { isLocalKind, SERVICE_URLS } from "./service-kinds";
import type { Service } from "./service-schema";

/** Dollars for one token. */
export interface Price {
  input: number;
  output: number;
}

const TIMEOUT_MS = 15_000;
const KEPT_MS = 24 * 60 * 60 * 1000;

const listSchema = z.object({
  data: z.array(
    z.object({
      id: z.string(),
      pricing: z.object({ completion: z.coerce.number(), prompt: z.coerce.number() }),
    }),
  ),
});

type PriceList = ReadonlyMap<string, Price>;

const readList = async (): Promise<PriceList> => {
  const answer = await fetch(`${SERVICE_URLS.openrouter}/models`, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const { data } = listSchema.parse(await answer.json());
  return new Map(
    data
      .filter(({ pricing }) => pricing.prompt >= 0 && pricing.completion >= 0)
      .map(({ id, pricing }) => [
        simpleName(id),
        { input: pricing.prompt, output: pricing.completion },
      ]),
  );
};

/** `claude-opus-5-6` and `claude-opus-5.6` are the same model. */
const simpleName = (model: string): string => model.toLowerCase().replaceAll(".", "-");

let kept: undefined | { at: number; list: Promise<PriceList> };

const currentList = (): Promise<PriceList> => {
  if (!kept || Date.now() - kept.at > KEPT_MS) {
    const list = readList();
    kept = { at: Date.now(), list };
    list.catch(() => {
      kept = undefined;
    });
  }
  return kept.list;
};

const FREE: Price = { input: 0, output: 0 };

const nameInList = ({ kind }: Service, model: string): string =>
  simpleName(kind === "openrouter" ? model : `${kind}/${model.replace(/^models\//, "")}`);

/**
 * OpenRouter shows the prices of all large services to everybody, and they are the same there.
 * Undefined when it does not know the model.
 */
export const priceOf = async (service: Service, model: string): Promise<Price | undefined> => {
  if (isLocalKind(service.kind)) {
    return FREE;
  }
  if (service.kind === "command" || service.kind === "custom") {
    return undefined;
  }
  try {
    return (await currentList()).get(nameInList(service, model));
  } catch {
    return undefined;
  }
};
