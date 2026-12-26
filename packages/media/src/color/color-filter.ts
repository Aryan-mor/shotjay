import { mkdir } from "node:fs/promises";
import type { ColorProfile } from "@packages/db/files/color-profile";
import { saveColorTable } from "./color-table";

/** Sony writes S-Log3 over the full range and with the matrix of HD video, without saying so. */
const INPUT: Record<ColorProfile, string> = {
  "dji-flat": "in_range=auto",
  normal: "in_range=auto",
  "s-log3": "in_range=full:in_color_matrix=bt709",
};

/** Back to the range that video players expect. */
export const VIDEO_RANGE = "scale=out_range=limited:out_color_matrix=bt709,format=yuv420p";

interface FilterParts {
  profile: ColorProfile;
  /** For ffmpeg: width and height, such as `480:-2`. */
  size: string;
  /** Where the color tables are kept. ffmpeg has to run in this folder to find them. */
  tableFolder: string;
}

/** Makes a picture smaller and gives it normal colors. */
export const colorFilter = async ({ profile, size, tableFolder }: FilterParts): Promise<string> => {
  await mkdir(tableFolder, { recursive: true });
  const scale = `scale=${size}:${INPUT[profile]}:out_range=full`;
  if (profile === "normal") {
    return scale;
  }
  const table = await saveColorTable(tableFolder, profile);
  return `${scale},format=gbrp10le,lut3d=${table}:interp=tetrahedral`;
};
