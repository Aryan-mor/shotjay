/** How a camera wrote its colors. "Log" and "flat" pictures look gray until they are corrected. */
export const COLOR_PROFILES = ["normal", "s-log3", "dji-flat"] as const;
export type ColorProfile = (typeof COLOR_PROFILES)[number];
