import { McpServer, type CallToolResult } from "@modelcontextprotocol/server";
import { agentCommands, runForAgent, type AgentRules } from "@packages/core/agents/agent-access";
import type { CommandOutput } from "@packages/core/commands";
import type { CoreContext } from "@packages/core/define-command";

export interface ToolServerOptions {
  /** The library that is open now. The user can switch to another one at any time. */
  context: () => CoreContext;
  /** Runs after an agent changed saved data. */
  onChange: () => void;
  version: string;
}

// Dots are allowed in MCP, but many AI models refuse them in tool names.
const toolName = (commandName: string): string => commandName.replaceAll(".", "_");

const toText = (value: unknown): string => (value === undefined ? "Done" : JSON.stringify(value));

const textResult = (text: string, isError: boolean): CallToolResult => ({
  content: [{ text, type: "text" }],
  isError,
});

/** These only add something. The other changes replace or remove what was there. */
const ADDING: ReadonlySet<string> = new Set([
  "films.add-moments",
  "films.create",
  "films.draft",
  "films.finish",
  "films.save-plan",
  "films.search",
  "films.shortlist",
  "reels.add",
  "reels.create",
  "reels.export",
  "songs.add-link",
]);

/** These answer with pictures, each with a text that says what it is. */
const PICTURES: ReadonlySet<string> = new Set(["films.look", "films.sheet", "moments.pictures"]);

/** Each picture after its text, so that the agent can tell them apart. */
const pictureResult = (pictures: CommandOutput<"moments.pictures">): CallToolResult => ({
  content: pictures.flatMap(({ id, jpeg }) => [
    { text: id, type: "text" as const },
    { data: jpeg, mimeType: "image/jpeg", type: "image" as const },
  ]),
});

/** Offers the commands that agents may use as tools. */
export const createToolServer = (
  { context, onChange, version }: ToolServerOptions,
  rules: AgentRules,
): McpServer => {
  const server = new McpServer({ name: "shotjay", version });
  for (const { description, effect, input, name } of agentCommands(rules)) {
    server.registerTool(
      toolName(name),
      {
        annotations: {
          destructiveHint: effect !== "read" && !ADDING.has(name),
          openWorldHint: false,
          readOnlyHint: effect === "read",
        },
        description,
        inputSchema: input,
      },
      async (toolInput: unknown) => {
        const result = await runForAgent(context(), name, toolInput, rules);
        if (!result.ok) {
          return textResult(result.problem, true);
        }
        if (effect !== "read") {
          onChange();
        }
        return PICTURES.has(name)
          ? pictureResult(result.value as CommandOutput<"moments.pictures">)
          : textResult(toText(result.value), false);
      },
    );
  }
  return server;
};
