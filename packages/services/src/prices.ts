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

/** Services also list a model with the day it came out, which has the same price. */
const withoutDate = (name: string): string =>
  name.replace(/-(?:\d{8}|\d{4}-\d{2}-\d{2}|latest)$/, "");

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

const nameInList = ({ kind }: Service, model: string): string => {
  if (kind === "openrouter") {
    return simpleName(model);
  }
  const maker = kind === "vertex" ? "google" : kind;
  return simpleName(`${maker}/${model.replace(/^(models|google)\//, "")}`);
};

/**
 * OpenRouter shows the prices of all large services to everybody, and they are the same there.
 * Undefined for what only the user can know the price of. Throws when a large service has no known
 * price, because then the limit of the user would not hold.
 */
export const priceOf = async (service: Service, model: string): Promise<Price | undefined> => {
  if (isLocalKind(service.kind)) {
    return FREE;
  }
  if (service.kind === "command" || service.kind === "custom") {
    return undefined;
  }
  const list = await currentList().catch((cause: unknown) => {
    throw new Error("The prices could not be read, so your limit cannot be kept. Try again.", {
      cause,
    });
  });
  const name = nameInList(service, model);
  const price = list.get(name) ?? list.get(withoutDate(name));
  if (!price) {
    throw new Error(
      `The price of ${model} is not known, so your limit cannot be kept. Take another model.`,
    );
  }
  return price;
};
