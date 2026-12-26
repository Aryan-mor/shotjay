import { execFile } from "node:child_process";
import { readdir } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { z } from "zod";
import type { FoundSong } from "./song-schema";
import { youtubeLink } from "./youtube-link";

const run = promisify(execFile);

const SEARCH_LIMIT = 60_000;
const DOWNLOAD_LIMIT = 10 * 60_000;
const MOST_OUTPUT = 32 * 1024 * 1024;
const LARGEST_FILE = "200M";

/** What the user has set for other uses of the tool does not count here. */
const ALWAYS = [
  ...["--ignore-config", "--no-playlist", "--no-warnings"],
  // YouTube needs one of them. A missing one is passed over.
  ...["--js-runtimes", "deno", "--js-runtimes", "node"],
];

const explain = (error: unknown): Error => {
  if (!(error instanceof Error)) {
    return new Error("yt-dlp failed");
  }
  if ("code" in error && error.code === "ENOENT") {
    return new Error("yt-dlp is not on this computer. Install it under Settings, Tools.");
  }
  const said = "stderr" in error && typeof error.stderr === "string" ? error.stderr : "";
  const last = said.trim().split("\n").at(-1) ?? "";
  const reason = last.replace(/^ERROR:\s*/, "") || "It took too long.";
  return new Error(`YouTube did not give the song. ${reason}`, { cause: error });
};

const askTool = async (args: readonly string[], limit: number, folder?: string) => {
  try {
    const { stdout } = await run("yt-dlp", [...ALWAYS, ...args], {
      cwd: folder,
      maxBuffer: MOST_OUTPUT,
      timeout: limit,
      windowsHide: true,
    });
    return stdout;
  } catch (error) {
    throw explain(error);
  }
};

const searchSchema = z.object({
  entries: z.array(
    z.object({ duration: z.number().nullish(), id: z.string(), title: z.string().nullish() }),
  ),
});

export const findSongs = async (words: string, count: number): Promise<FoundSong[]> => {
  const answer = await askTool(
    ["--flat-playlist", "--dump-single-json", "--", `ytsearch${count}:${words}`],
    SEARCH_LIMIT,
  );
  return searchSchema.parse(JSON.parse(answer)).entries.map(({ duration, id, title }) => ({
    link: `https://www.youtube.com/watch?v=${id}`,
    seconds: duration ?? null,
    title: title ?? id,
  }));
};

/** Downloads only the sound, into an empty folder. */
export const downloadSong = async (
  address: string,
  folder: string,
): Promise<{ file: string; title: string }> => {
  const title = await askTool(
    [
      ...["--format", "bestaudio/best", "--max-filesize", LARGEST_FILE],
      ...["--output", "song.%(ext)s", "--no-simulate", "--print", "title"],
      ...["--", youtubeLink(address)],
    ],
    DOWNLOAD_LIMIT,
    folder,
  );
  const [name] = (await readdir(folder)).filter((file) => file.startsWith("song."));
  if (!name) {
    throw new Error("This song is too large");
  }
  return { file: path.join(folder, name), title: title.trim() };
};
