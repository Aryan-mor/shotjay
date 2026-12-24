import { formatCount, formatTotalLength } from "@/lib/format";
import type { CommandOutput } from "@packages/core/commands";

export type SourceSummary = CommandOutput<"sources.list">[number];
export type FolderSummary = SourceSummary["folders"][number];

type FolderCount = "clipsWithoutProfile" | "duration" | "missing" | "photos" | "videos";

const sum = (folders: readonly FolderSummary[], field: FolderCount): number =>
  folders.reduce((total, folder) => total + folder[field], 0);

export const countClipsWithoutColor = ({ folders }: SourceSummary): number =>
  sum(folders, "clipsWithoutProfile");

/** "1,039 videos, 10.4 hours · 6,260 photos · 5 other files left out" */
export const describeSource = ({ folders, skippedFiles }: SourceSummary): string => {
  const videos = sum(folders, "videos");
  const photos = sum(folders, "photos");
  const missing = sum(folders, "missing");
  const parts = [
    videos > 0 && `${formatCount(videos, "video")}, ${formatTotalLength(sum(folders, "duration"))}`,
    photos > 0 && formatCount(photos, "photo"),
    missing > 0 && `${formatCount(missing, "file")} missing`,
    skippedFiles > 0 && `${formatCount(skippedFiles, "other file")} left out`,
  ];
  return parts.filter((part) => part !== false).join(" · ") || "No videos or photos";
};
