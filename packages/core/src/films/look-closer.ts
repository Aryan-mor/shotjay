import { fileIdSchema } from "@packages/db/files/file-schema";
import { findFileWithProfile } from "@packages/db/files/query";
import { secondsOf, type Candidate } from "@packages/film/candidate";
import { toFaceTrack } from "@packages/film/face-track";
import { tableFolderOf } from "@packages/media/picture/work-folder";
import { readAnywhere } from "../indexing/read-anywhere";
import { sizeOf } from "../indexing/steps";
import { DRAW_STRIP } from "../indexing/tasks";
import { cacheFolder } from "../library/library-paths";
import { createFaceFollower } from "./faces-in-shot";
import type { FilmParts } from "./film-parts";
import type { RenderContext } from "./render-film";

const PICTURES = 8;
/** The same as a shot in the frame `medium`. */
const FACES_HIGH = 5.2;
const MOST_HEIGHT = 0.98;

export interface Look {
  /** In seconds of the moment. */
  from: number;
  seconds: number;
  /** The short name of a person to look at. */
  who?: string | undefined;
}

export interface LabelledPicture {
  /** What the picture shows, for the agent that gets it. */
  id: string;
  jpeg: string;
}

const middle = (values: readonly number[]): number =>
  values.toSorted((one, other) => one - other)[Math.floor(values.length / 2)] ?? 0;

const round = (value: number): number => Math.round(value * 100) / 100;

/** Pictures from a moment in a row, with the times at which they are. */
export const lookCloser = async (
  context: RenderContext,
  { people }: FilmParts,
  candidate: Candidate,
  look: Look,
): Promise<LabelledPicture> => {
  const { db, folder, worker } = context;
  const fileId = fileIdSchema.parse(candidate.fileId);
  const file = findFileWithProfile(db, fileId);
  if (!file) {
    throw new Error("A file of this film is no longer in the library");
  }
  const isPhoto = candidate.kind === "photo";
  const from = isPhoto ? 0 : Math.min(look.from, Math.max(secondsOf(candidate) - 0.2, 0));
  const seconds = isPhoto ? 0 : Math.min(look.seconds, secondsOf(candidate) - from);
  const start = isPhoto ? 0 : candidate.start / 1000 + from;
  const person = people.find(({ short }) => short === look.who)?.value;
  const track = person
    ? toFaceTrack(await createFaceFollower(context)({ fileId, seconds, start }), person)
    : undefined;
  const crop =
    track && track.points.length > 0
      ? {
          height: Math.min(
            FACES_HIGH * middle(track.points.map(({ height }) => height)),
            MOST_HEIGHT,
          ),
          x: middle(track.points.map(({ x }) => x)),
          y: middle(track.points.map(({ y }) => y)),
        }
      : null;
  const jpeg = await readAnywhere(db, fileId, (place, source) =>
    worker.ask(DRAW_STRIP, {
      ...sizeOf(place),
      crop,
      file: source,
      kind: candidate.kind,
      pictures: isPhoto ? 1 : PICTURES,
      profile: file.profile ?? "normal",
      seconds,
      start,
      tableFolder: tableFolderOf(cacheFolder(folder)),
    }),
  );
  const step = seconds / PICTURES;
  const times = Array.from({ length: PICTURES }, (_, index) => round(from + (index + 0.5) * step));
  const found = track ? `, ${look.who} surely seen in ${Math.round(track.sure * 100)}%` : "";
  return {
    id: isPhoto
      ? `${candidate.id} photo${found}`
      : `${candidate.id} at ${times.join(", ")} s of ${round(secondsOf(candidate))} s${found}`,
    jpeg,
  };
};
