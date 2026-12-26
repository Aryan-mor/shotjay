export const FLAGS = ["favorite", "hidden"] as const;
export type Flag = (typeof FLAGS)[number];

/** The value of a flag that is set. */
export const FLAG_ON = "on";

/**
 * Takes back what was said before. It is saved, because without it an older mark on a longer stretch
 * would count again.
 */
export const UNSET = "unset";
