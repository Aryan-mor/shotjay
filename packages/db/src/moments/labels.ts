/** Every group of labels with its values. The UI translates them, the database does not. */
export const LABELS = {
  place: ["indoor", "outdoor"],
  time: ["day", "night"],
} as const;

export type LabelGroup = keyof typeof LABELS;
export type LabelValue = (typeof LABELS)[LabelGroup][number];

export const LABEL_GROUPS = ["place", "time"] as const satisfies readonly LabelGroup[];
