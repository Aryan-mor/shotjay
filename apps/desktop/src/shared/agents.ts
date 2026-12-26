import type { McpStatus } from "@packages/mcp/mcp-link";
import type { SetupKind } from "@packages/mcp/setup-text";

export const COPY_AGENT_SETUP_CHANNEL = "agents:copy-setup";
export const READ_AGENTS_CHANNEL = "agents:read";
export const RENEW_AGENT_KEY_CHANNEL = "agents:renew-key";
export const SHOW_PRIVATE_CHANNEL = "agents:show-private";
export const TURN_AGENTS_OFF_CHANNEL = "agents:turn-off";
export const TURN_AGENTS_ON_CHANNEL = "agents:turn-on";

export type AgentStatus = McpStatus;
export type AgentSetupKind = SetupKind;

/** Whether an agent on this computer may use the library. Only a person can change it. */
export interface AgentsApi {
  /** Puts what an agent needs on the clipboard, with the key. The UI never gets the key. */
  copySetup: (kind: AgentSetupKind) => Promise<void>;
  read: () => Promise<AgentStatus>;
  renewKey: () => Promise<AgentStatus>;
  setShowsPrivate: (showsPrivate: boolean) => Promise<AgentStatus>;
  turnOff: () => Promise<AgentStatus>;
  turnOn: () => Promise<AgentStatus>;
}
