import type { Reason } from "./use-moments";

const REASONS: Record<Reason, string> = {
  camera: "Camera",
  folder: "Folder name",
  mood: "Mood",
  name: "File name",
  person: "Person",
  picture: "Shown",
  speech: "Said",
};

export const describeReasons = (reasons: readonly Reason[]): string =>
  reasons.map((reason) => REASONS[reason]).join(", ");
