import type { CommandInput, CommandOutput } from "@packages/core/commands";

export type Film = CommandOutput<"films.read">;
export type Song = CommandOutput<"songs.list">[number];
export type PersonName = CommandOutput<"people.names">[number];

/** What the user can say about a film. */
export type FilmChange = Omit<CommandInput<"films.save">, "id">;

/** Every field saves itself, because the work on a film can change it too. */
export type SaveFilm = (change: FilmChange) => void;
