import { z } from "zod";
import { toProblem } from "@packages/core/problem";
import { serveMcp, type McpDoor } from "./serve";
import { setupText, type SetupKind } from "./setup-text";
import { createToken, tokenSchema } from "./token";
import type { ToolServerOptions } from "./tool-server";

/** What is kept between two starts of the app. */
export const accessSchema = z.object({
  /** Names of people and spoken words are for agents too. */
  showsPrivate: z.boolean(),
  /** Agent access is on when there is one. */
  token: tokenSchema.optional(),
});
export type Access = z.infer<typeof accessSchema>;

/** Must keep the access encrypted. */
export interface AccessStore {
  read: () => Promise<Access | undefined>;
  write: (access: Access) => Promise<void>;
}

export type McpStatus = { showsPrivate: boolean } & (
  { problem: string; state: "unavailable" } | { state: "off" | "on" }
);

interface McpLinkOptions extends ToolServerOptions {
  port: number;
  store: AccessStore;
}

export interface McpLink {
  close: () => Promise<void>;
  /** Makes a new token, so agents with the old one are locked out. */
  renewToken: () => Promise<McpStatus>;
  setShowsPrivate: (showsPrivate: boolean) => Promise<McpStatus>;
  /** What the user gives to an agent. Contains the token. Undefined while access is not on. */
  setup: (kind: SetupKind) => string | undefined;
  status: () => McpStatus;
  turnOff: () => Promise<McpStatus>;
  turnOn: () => Promise<McpStatus>;
}

/** Lets agents use the app. It starts off, and hides private words until the user says otherwise. */
export const openMcpLink = async ({
  port,
  store,
  ...options
}: McpLinkOptions): Promise<McpLink> => {
  let access: Access = (await store.read()) ?? { showsPrivate: false };
  let door: McpDoor | undefined;
  let problem = "";

  const status = (): McpStatus => {
    const { showsPrivate } = access;
    if (problem) {
      return { problem, showsPrivate, state: "unavailable" };
    }
    return { showsPrivate, state: door ? "on" : "off" };
  };

  const save = async (next: Access): Promise<void> => {
    await store.write(next);
    access = next;
  };

  const close = async (): Promise<void> => {
    await door?.close();
    door = undefined;
  };

  const turnOn = async (): Promise<McpStatus> => {
    await close();
    try {
      const token = access.token ?? createToken();
      await save({ ...access, token });
      door = await serveMcp({
        ...options,
        port,
        rules: () => ({ hidesPrivate: !access.showsPrivate }),
        token,
      });
      problem = "";
    } catch (error) {
      ({ problem } = toProblem(error));
    }
    return status();
  };

  const turnOff = async (): Promise<McpStatus> => {
    await close();
    problem = "";
    await save({ showsPrivate: access.showsPrivate });
    return status();
  };

  if (access.token) {
    await turnOn();
  }

  return {
    close,
    renewToken: async () => {
      await turnOff();
      return turnOn();
    },
    setShowsPrivate: async (showsPrivate) => {
      await save({ ...access, showsPrivate });
      return status();
    },
    setup: (kind) => (door && access.token ? setupText(kind, door.port, access.token) : undefined),
    status,
    turnOff,
    turnOn,
  };
};
