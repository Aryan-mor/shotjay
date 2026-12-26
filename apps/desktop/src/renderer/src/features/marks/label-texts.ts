import type { LabelGroup, LabelValue } from "@packages/db/moments/labels";

export const GROUP_TEXTS: Record<LabelGroup, string> = {
  mood: "Mood",
  place: "Place",
  shot: "Shot size",
  time: "Time",
};

export const LABEL_TEXTS: Record<LabelValue, string> = {
  aerial: "Aerial",
  calm: "Calm",
  "close-up": "Close-up",
  day: "By day",
  detail: "Detail",
  energetic: "Energetic",
  funny: "Funny",
  indoor: "Indoors",
  joyful: "Joyful",
  medium: "Medium",
  night: "At night",
  outdoor: "Outdoors",
  romantic: "Romantic",
  sad: "Sad",
  solemn: "Solemn",
  tender: "Tender",
  wide: "Wide",
};
