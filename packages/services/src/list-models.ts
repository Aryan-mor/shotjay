import { z } from "zod";
import { urlOf } from "./language-model";
import type { Service } from "./service-schema";

const TIMEOUT_MS = 15_000;
const ANTHROPIC_VERSION = "2023-06-01";
const SHOWN_ERROR_LENGTH = 200;

const modelsSchema = z.object({ data: z.array(z.object({ id: z.string() })) });

const headersOf = ({ key, kind }: Service): Record<string, string> => {
  if (kind === "anthropic") {
    return { "anthropic-version": ANTHROPIC_VERSION, "x-api-key": key };
  }
  return key ? { authorization: `Bearer ${key}` } : {};
};

/** The models that a service offers. It also shows whether the key and the address are right. */
export const listModels = async (service: Service): Promise<string[]> => {
  if (service.kind === "command") {
    return [];
  }
  const query = service.kind === "anthropic" ? "?limit=1000" : "";
  const answer = await fetch(`${urlOf(service)}/models${query}`, {
    headers: headersOf(service),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!answer.ok) {
    const said = (await answer.text()).slice(0, SHOWN_ERROR_LENGTH);
    throw new Error(`${service.name} answered ${answer.status}. ${said}`);
  }
  const { data } = modelsSchema.parse(await answer.json());
  return data.map(({ id }) => id.replace(/^models\//, "")).toSorted();
};
