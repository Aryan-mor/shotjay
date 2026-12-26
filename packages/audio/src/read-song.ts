import { readFile } from "node:fs/promises";
import path from "node:path";
import { streamTool, toolInput } from "@packages/media/run-tool";
import { MIX_RATE } from "./effects";
import { BEAT_SOUND_RATE, findBeats } from "./find-beats";
import type { SongFacts } from "./song-schema";

interface SongFiles {
  file: string;
  /** The copy that films play, without any loss. */
  target: string;
  /** An empty folder for unfinished files. */
  work: string;
}

/** Copies the sound of a file and finds its beats. The file can also be a video. */
export const readSong = async ({ file, target, work }: SongFiles): Promise<SongFacts> => {
  const mono = path.join(work, "mono.raw");
  await streamTool(
    [
      ...["-v", "error", "-nostats", "-progress", "pipe:1", "-i", toolInput(file)],
      ...["-map", "0:a:0", "-ac", "2", "-ar", String(MIX_RATE), "-c:a", "flac"],
      ...["-map_metadata", "-1", "-y", toolInput(target)],
      ...["-map", "0:a:0", "-ac", "1", "-ar", String(BEAT_SOUND_RATE), "-f", "f32le", "-y"],
      toolInput(mono),
    ],
    { folder: work, onData: () => undefined, onMessage: () => false },
  );
  const bytes = await readFile(mono);
  const sound = new Float32Array(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
  );
  return { ...findBeats(sound), duration: sound.length / BEAT_SOUND_RATE };
};
