/** Every group of labels with its values. The UI translates them, the database does not. */
export const LABELS = {
  mood: ["joyful", "tender", "calm", "energetic", "romantic", "funny", "solemn", "sad"],
  place: ["indoor", "outdoor"],
  shot: ["detail", "close-up", "medium", "wide", "aerial"],
  time: ["day", "night"],
} as const;

export type LabelGroup = keyof typeof LABELS;
export type LabelValue = (typeof LABELS)[LabelGroup][number];

export const LABEL_GROUPS = [
  "mood",
  "shot",
  "place",
  "time",
] as const satisfies readonly LabelGroup[];

/** Somebody says that no value of the group fits. It wins over a value of a weaker source. */
export const NO_LABEL = "none";

/** Who can say what a moment is. When they disagree, the first one counts. */
export const LABEL_SOURCES = ["user", "agent", "ai", "local"] as const;
export type LabelSource = (typeof LABEL_SOURCES)[number];
