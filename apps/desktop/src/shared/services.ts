import type { ServiceKind } from "@packages/services/service-kinds";

export const CHOOSE_SERVICES_CHANNEL = "services:choose";
export const LIST_SERVICE_MODELS_CHANNEL = "services:list-models";
export const READ_SERVICES_CHANNEL = "services:read";
export const REMOVE_SERVICE_CHANNEL = "services:remove";
export const SAVE_SERVICE_CHANNEL = "services:save";

/** A saved service without its key, which never comes back to the UI. */
export interface ServiceSummary {
  command: string;
  hasKey: boolean;
  id: string;
  kind: ServiceKind;
  name: string;
  seesPictures: boolean;
  url: string;
}

export interface ServiceChoices {
  director: { model: string; serviceId: string } | null;
  eyes: { model: string; serviceId: string } | null;
  limit: number;
}

export interface ServicesState extends ServiceChoices {
  services: ServiceSummary[];
}

export interface ServiceDraft extends Omit<ServiceSummary, "hasKey" | "id"> {
  /** Missing for a new one. */
  id?: string;
  /** Empty to keep the key that is saved. */
  key: string;
}

/** The AI services of the user. They belong to the user of this computer, not to a library. */
export interface ServicesApi {
  choose: (choices: ServiceChoices) => Promise<ServicesState>;
  listModels: (id: string) => Promise<string[]>;
  read: () => Promise<ServicesState>;
  remove: (id: string) => Promise<ServicesState>;
  save: (draft: ServiceDraft) => Promise<ServicesState>;
}
