import { z } from "zod";
import { urlOf } from "./language-model";
import type { Service } from "./service-schema";
import { VERTEX_MODELS_URL, vertexFetch } from "./vertex";

const TIMEOUT_MS = 15_000;
const ANTHROPIC_VERSION = "2023-06-01";
const SHOWN_ERROR_LENGTH = 200;

const modelsSchema = z.object({ data: z.array(z.object({ id: z.string() })) });

const vertexModelsSchema = z.object({
  nextPageToken: z.string().optional(),
  publisherModels: z.array(z.object({ name: z.string() })).default([]),
});

const headersOf = ({ key, kind }: Service): Record<string, string> => {
  if (kind === "anthropic") {
    return { "anthropic-version": ANTHROPIC_VERSION, "x-api-key": key };
  }
  return key ? { authorization: `Bearer ${key}` } : {};
};

const refused = async (service: Service, answer: Response): Promise<Error> => {
  const said = (await answer.text()).slice(0, SHOWN_ERROR_LENGTH);
  return new Error(`${service.name} answered ${answer.status}. ${said}`);
};

/** Google lists its models page by page, and only the Gemini ones can direct a film. */
const listVertexModels = async (service: Service): Promise<string[]> => {
  const ask = vertexFetch(service.key);
  const names: string[] = [];
  let page = "";
  do {
    const answer = await ask(`${VERTEX_MODELS_URL}?pageSize=100&pageToken=${page}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!answer.ok) {
      throw await refused(service, answer);
    }
    const { nextPageToken = "", publisherModels } = vertexModelsSchema.parse(await answer.json());
    names.push(...publisherModels.map(({ name }) => name.replace(/^.*\//, "")));
    page = encodeURIComponent(nextPageToken);
  } while (page !== "");
  return names.filter((name) => name.startsWith("gemini")).toSorted();
};

/** The models that a service offers. It also shows whether the key and the address are right. */
export const listModels = async (service: Service): Promise<string[]> => {
  if (service.kind === "command") {
    return [];
  }
  if (service.kind === "vertex") {
    return listVertexModels(service);
  }
  const query = service.kind === "anthropic" ? "?limit=1000" : "";
  const answer = await fetch(`${urlOf(service)}/models${query}`, {
    headers: headersOf(service),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!answer.ok) {
    throw await refused(service, answer);
  }
  const { data } = modelsSchema.parse(await answer.json());
  return data.map(({ id }) => id.replace(/^models\//, "")).toSorted();
};
