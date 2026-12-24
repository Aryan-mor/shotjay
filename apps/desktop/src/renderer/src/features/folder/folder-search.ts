import type { CommandInput } from "@packages/core/commands";

/** Which folder and page the address asks for. */
export type FolderSearch = CommandInput<"files.list">;

const textOf = (value: unknown): string => (typeof value === "string" ? value : "");

/** The core checks these values again. Here they only need the right type. */
export const toFolderSearch = ({
  folder,
  page,
  sourceId,
}: Record<string, unknown>): FolderSearch => ({
  folder: textOf(folder),
  page: typeof page === "number" ? page : 0,
  sourceId: textOf(sourceId),
});
