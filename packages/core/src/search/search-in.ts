/** What a search can look at: what is said, what is shown, and names of files, folders and cameras. */
export const SEARCH_IN = ["speech", "picture", "name"] as const;

export type SearchIn = (typeof SEARCH_IN)[number];
