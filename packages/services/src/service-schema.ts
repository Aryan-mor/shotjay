import { z } from "zod";
import { DEFAULT_LIMIT, MOST_LIMIT, needsKey, SERVICE_KINDS } from "./service-kinds";
import { readVertexKey } from "./vertex";

const LONGEST = { command: 2000, key: 10_000, model: 200, name: 60 };

export const serviceIdSchema = z.uuid().brand<"ServiceId">();
export type ServiceId = z.infer<typeof serviceIdSchema>;

export const serviceSchema = z
  .object({
    /** Only for a command: the command line, exactly as typed. */
    command: z.string().trim().max(LONGEST.command).default(""),
    id: serviceIdSchema,
    key: z.string().trim().max(LONGEST.key).default(""),
    kind: z.enum(SERVICE_KINDS),
    name: z.string().trim().min(1, "Give the service a name").max(LONGEST.name),
    /** Pictures of the footage may go there. Without it, only words do. */
    seesPictures: z.boolean().default(false),
    /** Only for another service. */
    url: z.union([z.literal(""), z.url({ protocol: /^https?$/ })]).default(""),
  })
  .refine(({ key, kind }) => !needsKey(kind) || key !== "", "This service needs a key")
  .refine(
    ({ key, kind }) => kind !== "vertex" || key === "" || readVertexKey(key) !== undefined,
    "Paste the whole key file of a service account",
  )
  .refine(({ command, kind }) => kind !== "command" || command !== "", "Write the command")
  .refine(({ kind, url }) => kind !== "custom" || url !== "", "Write the address of the service");
export type Service = z.infer<typeof serviceSchema>;

export const choiceSchema = z.object({
  model: z.string().trim().max(LONGEST.model).default(""),
  serviceId: serviceIdSchema,
});
export type Choice = z.infer<typeof choiceSchema>;

export const servicesSchema = z.object({
  director: choiceSchema.nullable().default(null),
  eyes: choiceSchema.nullable().default(null),
  /** The most that one film may cost, in dollars. */
  limit: z.number().positive().max(MOST_LIMIT).default(DEFAULT_LIMIT),
  services: z.array(serviceSchema).default([]),
});
export type Services = z.infer<typeof servicesSchema>;

export const NO_SERVICES: Services = servicesSchema.parse({});
