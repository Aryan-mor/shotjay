/** Only this computer can reach it. */
export const MCP_HOST = "127.0.0.1";
/** Not the port of StoryPilot, so that both apps can run together. */
export const MCP_PORT = 47_661;
export const MCP_PATH = "/mcp";
export const mcpUrl = (port: number): string => `http://${MCP_HOST}:${port}${MCP_PATH}`;
