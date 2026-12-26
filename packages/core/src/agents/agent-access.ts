import { z } from "zod";
import {
  COMMAND_LIST,
  runCommand,
  type CommandInfo,
  type CommandName,
  type CommandResult,
} from "../commands";
import type { CoreContext } from "../define-command";
import { toProblem } from "../problem";
import { SEARCH_IN } from "../search/search-in";

export interface AgentRules {
  /** Agents can learn neither who is in a moment nor what is said, not even by searching for it. */
  hidesPrivate: boolean;
}

/** These give names of people, also as words in a picture, or spoken words. */
const PRIVATE_COMMANDS: ReadonlySet<string> = new Set([
  "films.sheet",
  "people.in-moment",
  "people.names",
  "speech.read",
]);

/** A large library has more moments than an agent can read in one answer. */
const IDS_PER_ANSWER = 200;
const MOST_IDS_PER_ANSWER = 500;
/** An MCP client such as Claude Code puts aside an answer of more than 50,000 characters. */
const MOMENTS_PER_AGENT_READ = 40;

const fieldsSchema = z.record(z.string(), z.unknown());

/** Without it, an agent would take the answer to a search for a sentence as the whole truth. */
const HIDDEN_SEARCH_NOTE =
  "The user hides spoken words and names of people from agents, so neither is searched.";

const agentNote = (name: string, { hidesPrivate }: AgentRules): string => {
  if (name === "moments.read") {
    return `Agents can read at most ${MOMENTS_PER_AGENT_READ} at a time.`;
  }
  return hidesPrivate && name === "moments.search" ? HIDDEN_SEARCH_NOTE : "";
};

const describeFor = (command: CommandInfo, rules: AgentRules): CommandInfo => {
  const note = agentNote(command.name, rules);
  return note ? { ...command, description: `${command.description} ${note}` } : command;
};

export const agentCommands = (rules: AgentRules) =>
  COMMAND_LIST.filter(
    ({ agents, name }) => agents && !(rules.hidesPrivate && PRIVATE_COMMANDS.has(name)),
  ).map((command) => describeFor(command, rules));

type Fields = z.output<typeof fieldsSchema>;

const withoutPrivate = (name: string, input: Fields): Fields => {
  if (Array.isArray(input.people) && input.people.length > 0) {
    throw new Error("Names of people are hidden from agents");
  }
  if (name !== "moments.search") {
    return input;
  }
  const wanted = z.array(z.enum(SEARCH_IN)).parse(input.searchIn);
  const searchIn = wanted.filter((place) => place !== "speech");
  if (searchIn.length === 0) {
    throw new Error("Spoken words are hidden from agents");
  }
  return { ...input, searchIn, withNames: false };
};

/** Keeps an answer small enough for an agent. */
const withPage = (name: string, input: Fields): Fields => {
  const { ids } = input;
  if (name === "moments.read" && Array.isArray(ids) && ids.length > MOMENTS_PER_AGENT_READ) {
    throw new Error(`Read at most ${MOMENTS_PER_AGENT_READ} moments at a time`);
  }
  return name === "moments.find"
    ? { ...input, limit: Math.min(Number(input.limit ?? IDS_PER_ANSWER), MOST_IDS_PER_ANSWER) }
    : input;
};

/** Runs a command for an agent, with less than a person can do and see. */
export const runForAgent = async (
  context: CoreContext,
  name: string,
  input: unknown,
  rules: AgentRules,
): Promise<CommandResult<CommandName>> => {
  try {
    const command = agentCommands(rules).find((one) => one.name === name);
    if (!command) {
      throw new Error("Agents may not do this");
    }
    // Parsed first, so that the rules see what the command will see, defaults included.
    const parsed = fieldsSchema.parse(command.input.parse(input));
    const allowed = rules.hidesPrivate ? withoutPrivate(name, parsed) : parsed;
    return await runCommand(context, name, withPage(name, allowed));
  } catch (error) {
    return toProblem(error);
  }
};
