import { mcpUrl } from "./address";
import { bearer } from "./token";

const SERVER_NAME = "shotjay";

/** `claudeCode` is a terminal command. `json` is the settings format most other agents read. */
export const SETUP_KINDS = ["claudeCode", "json"] as const;
export type SetupKind = (typeof SETUP_KINDS)[number];

const claudeCodeCommand = (port: number, token: string): string =>
  `claude mcp add --scope user --transport http ${SERVER_NAME} ${mcpUrl(port)} --header "Authorization: ${bearer(token)}"`;

const jsonSettings = (port: number, token: string): string => {
  const server = { headers: { Authorization: bearer(token) }, type: "http", url: mcpUrl(port) };
  return JSON.stringify({ mcpServers: { [SERVER_NAME]: server } }, null, 2);
};

/** Contains the token. */
export const setupText = (kind: SetupKind, port: number, token: string): string =>
  kind === "claudeCode" ? claudeCodeCommand(port, token) : jsonSettings(port, token);
