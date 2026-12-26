import type { z } from "zod";
import type { Library } from "./library/library";

/** What every command can use. */
export type CoreContext = Pick<
  Library,
  | "db"
  | "faceGroups"
  | "faceHistory"
  | "films"
  | "folder"
  | "models"
  | "queue"
  | "search"
  | "services"
  | "speaker"
  | "speechWasm"
  | "worker"
>;

/** What a command does to saved data. An agent's app uses it to decide when to ask the user. */
export type CommandEffect = "delete" | "read" | "write";

interface CommandParts<Input extends z.ZodType, Output> {
  /** Whether an AI agent may run it. Otherwise only a person can, in the app. */
  agents: boolean;
  /** Tells a person or an agent what the command does. */
  description: string;
  effect: CommandEffect;
  input: Input;
  run: (context: CoreContext, input: z.output<Input>) => Output;
}

/** One thing the app can do. The UI and MCP call the same commands, and the input is always checked. */
export const defineCommand = <Input extends z.ZodType, Output>({
  input,
  run,
  ...about
}: CommandParts<Input, Output>) => ({
  ...about,
  input,
  run: (context: CoreContext, rawInput: unknown): Output => run(context, input.parse(rawInput)),
});
