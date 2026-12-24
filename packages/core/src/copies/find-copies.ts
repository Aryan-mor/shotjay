import path from "node:path";
import type { CopyCandidate } from "@packages/db/copies/query";
import type { FileId } from "@packages/db/files/file-schema";

/** Sony writes a small version `C0001S03.MP4` of `C0001.MP4` into a folder of its own. */
const SMALL_NAME = /^(?<name>.+)S\d{2}$/i;
const SMALL_FOLDER = "SUB";
const CLIP_FOLDER = "CLIP";

/** The two versions can differ by less than a frame. */
const TOLERANCE = 100;

/** Between equal files, the first one that is better in one of these counts. */
const PREFERENCES: ((file: CopyCandidate) => boolean)[] = [
  ({ hasMoments }) => hasMoments,
  ({ isStarted }) => isStarted,
  ({ isHere }) => isHere,
  ({ copyOf }) => copyOf === null,
];

const compare = (one: CopyCandidate, other: CopyCandidate): number => {
  for (const isBetter of PREFERENCES) {
    const difference = Number(isBetter(other)) - Number(isBetter(one));
    if (difference !== 0) {
      return difference;
    }
  }
  return 0;
};

const placeOf = (sourceId: string, folder: string, name: string): string =>
  [sourceId, folder, name].join("/").toLowerCase();

const stemOf = (name: string): string => path.posix.parse(name).name;

/** The places where the large version of a small file can be, or none if this is not a small file. */
const largePlaces = ({ folder, name, sourceId }: CopyCandidate): string[] => {
  const { base, dir } = path.posix.parse(folder);
  const large = SMALL_NAME.exec(stemOf(name))?.groups?.name;
  if (!large || base.toUpperCase() !== SMALL_FOLDER) {
    return [];
  }
  return [dir, path.posix.join(dir, CLIP_FOLDER)].map((parent) => placeOf(sourceId, parent, large));
};

const hasSameLength = (one: CopyCandidate, other: CopyCandidate): boolean =>
  one.duration !== null &&
  other.duration !== null &&
  Math.abs(one.duration - other.duration) <= TOLERANCE;

/** Finds the main file of every copy: of files with the same content, and of small camera versions. */
export const findCopies = (files: readonly CopyCandidate[]): Map<FileId, FileId> => {
  const byPlace = new Map(
    files
      .filter(({ duration }) => duration !== null)
      .map((file) => [placeOf(file.sourceId, file.folder, stemOf(file.name)), file]),
  );
  const largeOf = new Map<string, string>();
  for (const file of files) {
    const large = largePlaces(file)
      .map((place) => byPlace.get(place))
      .find((other) => other && hasSameLength(file, other));
    if (large && large.fingerprint !== file.fingerprint) {
      largeOf.set(file.fingerprint, large.fingerprint);
    }
  }

  const byContent = Map.groupBy(files, ({ fingerprint }) => fingerprint);
  const mainOf = new Map<string, FileId>();
  for (const [fingerprint, same] of byContent) {
    const [main] = same.toSorted(compare);
    if (main && !largeOf.has(fingerprint)) {
      mainOf.set(fingerprint, main.id);
    }
  }

  const copies = new Map<FileId, FileId>();
  for (const { fingerprint, id } of files) {
    const main = mainOf.get(largeOf.get(fingerprint) ?? fingerprint);
    if (main && main !== id) {
      copies.set(id, main);
    }
  }
  return copies;
};
