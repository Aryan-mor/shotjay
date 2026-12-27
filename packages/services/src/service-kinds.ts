/** Who can answer. `custom` is any other service with OpenAI-style addresses. */
export const SERVICE_KINDS = [
  "openrouter",
  "anthropic",
  "openai",
  "google",
  "vertex",
  "lmstudio",
  "ollama",
  "custom",
  "command",
] as const;
export type ServiceKind = (typeof SERVICE_KINDS)[number];

export const SERVICE_TITLES: Record<ServiceKind, string> = {
  anthropic: "Anthropic",
  command: "A command on this computer",
  custom: "Another service",
  google: "Google AI Studio",
  lmstudio: "LM Studio",
  ollama: "Ollama",
  openai: "OpenAI",
  openrouter: "OpenRouter",
  vertex: "Google Vertex AI",
};

/** Where each one answers in the style of OpenAI, except for Anthropic, which has its own. */
export const SERVICE_URLS = {
  anthropic: "https://api.anthropic.com/v1",
  google: "https://generativelanguage.googleapis.com/v1beta/openai",
  lmstudio: "http://127.0.0.1:1234/v1",
  ollama: "http://127.0.0.1:11434/v1",
  openai: "https://api.openai.com/v1",
  openrouter: "https://openrouter.ai/api/v1",
} as const satisfies Partial<Record<ServiceKind, string>>;

const LOCAL_KINDS: readonly ServiceKind[] = ["lmstudio", "ollama"];
const KEYLESS_KINDS: readonly ServiceKind[] = [...LOCAL_KINDS, "command"];

/** Nothing leaves the computer, and nothing costs money. */
export const isLocalKind = (kind: ServiceKind): boolean => LOCAL_KINDS.includes(kind);

export const needsKey = (kind: ServiceKind): boolean =>
  !KEYLESS_KINDS.includes(kind) && kind !== "custom";

/** A command knows its own model. */
export const needsModel = (kind: ServiceKind): boolean => kind !== "command";

/** Whether pictures may go there: always on this computer, and otherwise with the yes of the user. */
export const seesPictures = (service: { kind: ServiceKind; seesPictures: boolean }): boolean =>
  isLocalKind(service.kind) || service.seesPictures;

/** The director plans and criticizes. The eyes describe what is in the pictures. */
export const SERVICE_JOBS = ["director", "eyes"] as const;
export type ServiceJob = (typeof SERVICE_JOBS)[number];

export const DEFAULT_LIMIT = 1;
export const MOST_LIMIT = 100;
