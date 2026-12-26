import { formatDay } from "@/lib/format";
import type { CommandOutput } from "@packages/core/commands";

export type Camera = CommandOutput<"cameras.list">[number];

export const describeCamera = ({ camera }: Camera): string => camera || "Unknown camera";

/** "May 1, 2024" or "May 1, 2024 to May 3, 2024" */
export const describeDays = (first: Date | null, last: Date | null): string => {
  if (!first || !last) {
    return "No dates";
  }
  const [from, to] = [formatDay(first), formatDay(last)];
  return from === to ? from : `${from} to ${to}`;
};
