import path from "node:path";
import type { Connection } from "@packages/db/database";
import type { FileId } from "@packages/db/files/file-schema";
import type { Language, Sentence } from "@packages/db/speech/speech-schema";
import { WORK_FOLDER } from "@packages/media/picture/work-folder";
import type { Span } from "@packages/speech/sound";
import { readAnywhere } from "../indexing/read-anywhere";
import { TRANSCRIBE } from "../indexing/tasks";
import type { Worker } from "../indexing/worker";
import { cacheFolder } from "../library/library-paths";

/** What it takes to hear a file. */
export interface Hearing {
  /** The process that only recognizes speech. */
  speaker: Worker;
  /** `tinyasr.wasm`, which is part of the app. */
  speechWasm: string;
}

interface Request extends Hearing {
  db: Connection;
  fileId: FileId;
  /** The folder of the library. */
  folder: string;
  languages: readonly Language[];
  model: string;
  span?: Span;
}

/** Asks for what is said in a file, from the quickest place that has its sound. */
export const askSpeaker = ({
  db,
  fileId,
  folder,
  languages,
  model,
  span,
  speaker,
  speechWasm,
}: Request): Promise<Sentence[]> =>
  readAnywhere(db, fileId, (place, file) => {
    if (!place.hasSound) {
      throw new Error("This file has no sound");
    }
    return speaker.ask(TRANSCRIBE, {
      file,
      languages: [...languages],
      model,
      span,
      wasm: speechWasm,
      work: path.join(cacheFolder(folder), WORK_FOLDER),
    });
  });
