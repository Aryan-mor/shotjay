import type { CommandInput } from "@packages/core/commands";

/** Which reel the address asks for. */
export type ReelSearch = Partial<CommandInput<"reels.read">>;

/** The core checks the id again. Here it only needs the right type. */
export const toReelSearch = ({ id }: Record<string, unknown>): ReelSearch =>
  typeof id === "string" ? { id } : {};
