import type { CommandInput } from "@packages/core/commands";

/** Which film the address asks for. */
export type FilmSearch = Partial<CommandInput<"films.read">>;

/** The core checks the id again. Here it only needs the right type. */
export const toFilmSearch = ({ id }: Record<string, unknown>): FilmSearch =>
  typeof id === "string" ? { id } : {};
