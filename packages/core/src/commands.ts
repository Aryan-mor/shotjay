import { z } from "zod";
import { CAMERA_COMMANDS } from "./cameras/camera-commands";
import type { CommandEffect, CoreContext } from "./define-command";
import { FACE_COMMANDS } from "./faces/face-commands";
import { FILE_COMMANDS } from "./files/file-commands";
import { FILM_COMMANDS } from "./films/film-commands";
import { INDEXING_COMMANDS } from "./indexing/indexing-commands";
import { MARK_COMMANDS } from "./marks/mark-commands";
import { MODEL_COMMANDS } from "./models/model-commands";
import { MOMENT_COMMANDS } from "./moments/moment-commands";
import { toProblem, type Problem } from "./problem";
import { REEL_COMMANDS } from "./reels/reel-commands";
import { SONG_COMMANDS } from "./songs/song-commands";
import { SOURCE_COMMANDS } from "./sources/source-commands";
import { SPEECH_COMMANDS } from "./speech/speech-commands";

const COMMANDS = {
  ...CAMERA_COMMANDS,
  ...FACE_COMMANDS,
  ...FILE_COMMANDS,
  ...FILM_COMMANDS,
  ...INDEXING_COMMANDS,
  ...MARK_COMMANDS,
  ...MODEL_COMMANDS,
  ...MOMENT_COMMANDS,
  ...REEL_COMMANDS,
  ...SONG_COMMANDS,
  ...SOURCE_COMMANDS,
  ...SPEECH_COMMANDS,
};

type Commands = typeof COMMANDS;
export type CommandName = keyof Commands;
export type CommandInput<Name extends CommandName> = z.input<Commands[Name]["input"]>;
export type CommandOutput<Name extends CommandName> = Awaited<ReturnType<Commands[Name]["run"]>>;
export type CommandResult<Name extends CommandName> =
  Problem | { ok: true; value: CommandOutput<Name> };

export interface CommandInfo {
  agents: boolean;
  description: string;
  effect: CommandEffect;
  input: z.ZodType;
  name: string;
}

/** Every command, for callers that offer all of them, such as MCP. */
export const COMMAND_LIST: readonly CommandInfo[] = Object.entries(COMMANDS).map(
  ([name, { agents, description, effect, input }]) => ({
    agents,
    description,
    effect,
    input,
    name,
  }),
);

const commandNameSchema = z
  .string()
  .refine((name): name is CommandName => Object.hasOwn(COMMANDS, name), "Unknown command");

/** Runs a command for a caller that cannot be trusted to send the right name or input. */
export const runCommand = async (
  context: CoreContext,
  name: unknown,
  input: unknown,
): Promise<CommandResult<CommandName>> => {
  try {
    const value = await COMMANDS[commandNameSchema.parse(name)].run(context, input);
    return { ok: true, value };
  } catch (error) {
    return toProblem(error);
  }
};
