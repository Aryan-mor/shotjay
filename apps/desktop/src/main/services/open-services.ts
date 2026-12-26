import { ipcMain } from "electron";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { ServiceDesk } from "@packages/core/library/library";
import { listModels } from "@packages/services/list-models";
import { isLocalKind, type ServiceKind } from "@packages/services/service-kinds";
import {
  NO_SERVICES,
  serviceIdSchema,
  serviceSchema,
  servicesSchema,
  type Choice,
  type Service,
  type Services,
} from "@packages/services/service-schema";
import {
  CHOOSE_SERVICES_CHANNEL,
  LIST_SERVICE_MODELS_CHANNEL,
  READ_SERVICES_CHANNEL,
  REMOVE_SERVICE_CHANNEL,
  SAVE_SERVICE_CHANNEL,
  type ServicesState,
} from "../../shared/services";
import { createEncryptedStore } from "../encrypted-store";

const draftSchema = z.looseObject({ id: serviceIdSchema.optional(), key: z.string() });
const choicesSchema = servicesSchema.omit({ services: true });

const withoutKeys = ({ services, ...choices }: Services): ServicesState => ({
  ...choices,
  services: services.map(({ key, ...service }) => ({ ...service, hasKey: key !== "" })),
});

/** A saved key only stays while it goes to the same place. */
const keyFor = (draft: { key: string; kind?: unknown; url?: unknown }, saved?: Service): string => {
  const isSamePlace = saved?.kind === draft.kind && saved?.url === draft.url;
  return draft.key === "" && isSamePlace ? (saved?.key ?? "") : draft.key;
};

export interface SavedServices extends ServiceDesk {
  /** Adds a service on this computer if it is missing, and lets it do the jobs that nobody does. */
  useLocal: (kind: ServiceKind, name: string, model: string) => Promise<void>;
}

export const openServices = (): SavedServices => {
  const store = createEncryptedStore("services.bin", servicesSchema);
  const read = async (): Promise<Services> => (await store.read()) ?? NO_SERVICES;

  const save = async (services: Services): Promise<ServicesState> => {
    await store.write(services);
    return withoutKeys(services);
  };

  ipcMain.handle(READ_SERVICES_CHANNEL, async () => withoutKeys(await read()));

  ipcMain.handle(SAVE_SERVICE_CHANNEL, async (_event, input: unknown) => {
    const { id = serviceIdSchema.parse(randomUUID()), ...draft } = draftSchema.parse(input);
    const { services, ...choices } = await read();
    const saved = services.find((one) => one.id === id);
    const parsed = serviceSchema.safeParse({ ...draft, id, key: keyFor(draft, saved) });
    if (!parsed.success) {
      throw new Error(parsed.error.issues.map(({ message }) => message).join(". "));
    }
    const others = services.filter((one) => one.id !== id);
    return save({ ...choices, services: [...others, parsed.data] });
  });

  ipcMain.handle(REMOVE_SERVICE_CHANNEL, async (_event, input: unknown) => {
    const id = serviceIdSchema.parse(input);
    const { director, eyes, services, ...rest } = await read();
    const kept = (choice: Choice | null): Choice | null =>
      choice?.serviceId === id ? null : choice;
    return save({
      ...rest,
      director: kept(director),
      eyes: kept(eyes),
      services: services.filter((one) => one.id !== id),
    });
  });

  ipcMain.handle(CHOOSE_SERVICES_CHANNEL, async (_event, input: unknown) => {
    const { services } = await read();
    return save({ ...choicesSchema.parse(input), services });
  });

  ipcMain.handle(LIST_SERVICE_MODELS_CHANNEL, async (_event, input: unknown) => {
    const id = serviceIdSchema.parse(input);
    const service = (await read()).services.find((one) => one.id === id);
    if (!service) {
      throw new Error("This service is no longer saved");
    }
    return listModels(service);
  });

  return {
    read,
    useLocal: async (kind, name, model) => {
      if (!isLocalKind(kind)) {
        throw new Error("This service is not on this computer");
      }
      const { director, eyes, services, ...rest } = await read();
      const saved =
        services.find((one) => one.kind === kind) ??
        serviceSchema.parse({ id: randomUUID(), kind, name });
      const choice = { model, serviceId: saved.id };
      const others = services.filter(({ id }) => id !== saved.id);
      await save({
        ...rest,
        director: director ?? choice,
        eyes: eyes ?? choice,
        services: [...others, saved],
      });
    },
  };
};
