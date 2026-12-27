import { createAnthropic } from "@ai-sdk/anthropic";
import { createOpenAI } from "@ai-sdk/openai";
import type { LanguageModel } from "ai";
import { SERVICE_URLS } from "./service-kinds";
import type { Service } from "./service-schema";
import { vertexFetch, vertexUrl } from "./vertex";

/** A server on this computer wants some key, but does not look at it. */
const NO_KEY = "none";

export const urlOf = ({ key, kind, url }: Service): string => {
  if (kind === "command") {
    throw new Error("A command has no address");
  }
  if (kind === "vertex") {
    return vertexUrl(key);
  }
  return kind === "custom" ? url : SERVICE_URLS[kind];
};

// The address is always given, so that an environment variable cannot send a key to another place.
export const languageModel = (service: Service, model: string): LanguageModel => {
  if (service.kind === "vertex") {
    // The key signs the requests and is never sent itself.
    const vertex = createOpenAI({
      apiKey: NO_KEY,
      baseURL: urlOf(service),
      fetch: vertexFetch(service.key),
    });
    return vertex.chat(`google/${model.replace(/^google\//, "")}`);
  }
  const settings = { apiKey: service.key || NO_KEY, baseURL: urlOf(service) };
  return service.kind === "anthropic"
    ? createAnthropic(settings)(model)
    : createOpenAI(settings).chat(model);
};
