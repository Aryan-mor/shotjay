import { app, clipboard, ipcMain } from "electron";
import { z } from "zod";
import { MCP_PORT } from "@packages/mcp/address";
import { accessSchema, openMcpLink, type McpLink } from "@packages/mcp/mcp-link";
import { SETUP_KINDS } from "@packages/mcp/setup-text";
import {
  COPY_AGENT_SETUP_CHANNEL,
  READ_AGENTS_CHANNEL,
  RENEW_AGENT_KEY_CHANNEL,
  SHOW_PRIVATE_CHANNEL,
  TURN_AGENTS_OFF_CHANNEL,
  TURN_AGENTS_ON_CHANNEL,
} from "../../shared/agents";
import { createEncryptedStore } from "../encrypted-store";
import type { CurrentLibrary } from "../library/current-library";

const setupKindSchema = z.enum(SETUP_KINDS);

const registerAgentHandlers = (link: McpLink): void => {
  ipcMain.handle(READ_AGENTS_CHANNEL, link.status);
  ipcMain.handle(RENEW_AGENT_KEY_CHANNEL, link.renewToken);
  ipcMain.handle(TURN_AGENTS_OFF_CHANNEL, link.turnOff);
  ipcMain.handle(TURN_AGENTS_ON_CHANNEL, link.turnOn);
  ipcMain.handle(SHOW_PRIVATE_CHANNEL, (_event, showsPrivate: unknown) =>
    link.setShowsPrivate(z.boolean().parse(showsPrivate)),
  );
  ipcMain.handle(COPY_AGENT_SETUP_CHANNEL, async (_event, kind: unknown) => {
    const text = link.setup(setupKindSchema.parse(kind));
    if (text === undefined) {
      throw new Error("Agent access is off");
    }
    await clipboard.writeText(text);
  });
};

/** Lets agents in, if the user turned that on. Its choice is kept for this user, not in a library. */
export const openAgentAccess = async (library: CurrentLibrary): Promise<McpLink> => {
  const link = await openMcpLink({
    context: library.get,
    onChange: library.announce,
    port: MCP_PORT,
    store: createEncryptedStore("agent-access.bin", accessSchema),
    version: app.getVersion(),
  });
  registerAgentHandlers(link);
  return link;
};
