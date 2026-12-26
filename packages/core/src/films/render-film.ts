import { access, mkdir } from "node:fs/promises";
import path from "node:path";
import type { FileId } from "@packages/db/files/file-schema";
import { fileIdSchema } from "@packages/db/files/file-schema";
import { findFileWithProfile } from "@packages/db/files/query";
import { listReadingPlaces } from "@packages/db/files/reading-places";
import { toCameraPath } from "@packages/film/camera-path";
import type { Candidate } from "@packages/film/candidate";
import { secondsOf } from "@packages/film/candidate";
import { toFaceTrack, type FaceTrack } from "@packages/film/face-track";
import { toFilmText } from "@packages/film/film-text";
import { sourcesOf, type FilmPlan, type ShotSource } from "@packages/film/plan-schema";
import { sourceLength, sourceTime, type Playback } from "@packages/film/playback";
import { toTimeline, type TimedShot, type Timeline } from "@packages/film/timeline";
import { FILM_RATE } from "@packages/film/vocabulary";
import { DISSOLVE_FRAMES, type FilmShot, type JoinFilm } from "@packages/media/film/film-schema";
import { withWorkFolder } from "@packages/media/picture/work-folder";
import type { CoreContext } from "../define-command";
import { pathOf } from "../indexing/read-anywhere";
import { FILM_SHOT, JOIN_FILM, MIX_FILM } from "../indexing/tasks";
import { cacheFolder, filmPartFolder, songFile } from "../library/library-paths";
import { isReady, trimPreviews } from "../previews/preview-cache";
import { createFaceFollower, partName, type FaceFollower } from "./faces-in-shot";
import type { FilmParts } from "./film-parts";
import { createLimit } from "./limit";

export type RenderContext = Pick<CoreContext, "db" | "folder" | "models" | "worker">;

/** Changes when shots are drawn in another way, so that saved ones are made again. */
const VERSION = 3;
/** The same for the sound. */
const SOUND_VERSION = 4;
const SHOTS_AT_ONCE = 3;
const MOST_PART_BYTES = 12 * 1024 ** 3;
/** Below this, a face was found in too few pictures to trust it. */
const LEAST_SURE = 0.25;

const SIZES = {
  draft: { height: 540, width: 960 },
  final: { height: 1080, width: 1920 },
} as const;
export type RenderSize = keyof typeof SIZES;

/** From the file itself, never from the small version that a camera writes next to it. */
const originalOf = async ({ db }: RenderContext, id: FileId) => {
  const file = findFileWithProfile(db, id);
  if (!file?.width || !file.height) {
    throw new Error("A file of this film is no longer in the library");
  }
  const places = listReadingPlaces(db, id).filter(
    (place) => place.id === id || place.fingerprint === file.fingerprint,
  );
  for (const place of places) {
    try {
      await access(pathOf(place));
      return { ...file, height: file.height, path: pathOf(place), width: file.width };
    } catch {
      // The next copy may be on a drive that is there.
    }
  }
  throw new Error(`${file.name} cannot be read. Connect its drive and try again.`);
};

interface ShotParts {
  follow: FaceFollower;
  /** The place of the shot in the film. */
  index: number;
  notes: string[];
  parts: FilmParts;
  shot: TimedShot;
  size: RenderSize;
  tail: number;
}

const candidateOf = ({ facts }: FilmParts, id: string): Candidate => {
  const candidate = facts.candidates.find((one) => one.id === id);
  if (!candidate) {
    throw new Error(`There is no moment ${id}`);
  }
  return candidate;
};

/** The people the camera follows. Without a word about it, everybody of the film who is there. */
const followed = (shot: TimedShot["shot"], source: ShotSource, candidate: Candidate): string[] => {
  if (shot.frame === "full") {
    return [];
  }
  return source.who.length > 0 ? source.who : candidate.people;
};

const panelOf = async (
  context: RenderContext,
  { follow, index, notes, parts, shot: timed, size, tail }: ShotParts,
  source: ShotSource,
  count: number,
): Promise<FilmShot["panels"][number]> => {
  const { beat, end, shot, start } = timed;
  const candidate = candidateOf(parts, source.moment);
  const fileId = fileIdSchema.parse(candidate.fileId);
  const file = await originalOf(context, fileId);
  const frames = end - start;
  const isPhoto = candidate.kind === "photo";
  const playback: Playback = { beat, length: frames / FILM_RATE, speed: shot.speed };
  const left = isPhoto ? 0 : Math.max(secondsOf(candidate) - source.from, 0);
  const times = Array.from({ length: frames + tail }, (_, frame) =>
    isPhoto ? 0 : Math.min(sourceTime(frame / FILM_RATE, playback, candidate.rate), left),
  );
  const who = followed(shot, source, candidate);
  const from = isPhoto ? 0 : candidate.start / 1000 + source.from;
  const samples =
    who.length > 0
      ? await follow({
          fileId,
          seconds: isPhoto ? 0 : sourceLength(playback, candidate.rate),
          start: from,
        })
      : [];
  const tracks = who.flatMap((short): FaceTrack[] => {
    const person = parts.people.find((one) => one.short === short)?.value;
    const track = toFaceTrack(samples, person ?? "");
    const isWanted = source.who.includes(short);
    if (isWanted && track.sure < LEAST_SURE) {
      notes.push(`Shot ${shot.id}: ${short} is hard to see in ${source.moment}.`);
    }
    return track.points.length > 0 ? [track] : [];
  });
  const { height, width } = SIZES[size];
  return {
    file: file.path,
    height: file.height,
    kind: candidate.kind,
    path: toCameraPath({
      beat,
      camera: shot.camera,
      frame: shot.frame,
      length: playback.length,
      ratio: width / count / height,
      seed: index,
      source: { height: file.height, width: file.width },
      times,
      tracks,
    }),
    profile: file.profile ?? "normal",
    start: from,
    times,
    width: file.width,
  };
};

interface DrawnShot {
  file: string;
  tail: string | undefined;
}

export interface Progress {
  /** Throws when the user stopped the film. */
  check: () => void;
  /** From 0 to 1. */
  report: (part: number) => void;
}

const drawShots = async (
  context: RenderContext,
  parts: FilmParts,
  { plan, size, timeline }: { plan: FilmPlan; size: RenderSize; timeline: Timeline },
  { check, report }: Progress,
) => {
  const { folder, worker } = context;
  const target = filmPartFolder(folder);
  await mkdir(target, { recursive: true });
  const follow = createFaceFollower(context);
  const limit = createLimit(SHOTS_AT_ONCE);
  const notes: string[] = [];
  let done = 0;

  const draw = async (
    shot: TimedShot,
    index: number,
    before: Promise<DrawnShot> | undefined,
  ): Promise<DrawnShot> => {
    const next = timeline.shots[index + 1]?.shot;
    const tail = next?.transition === "dissolve" ? DISSOLVE_FRAMES : 0;
    const isDissolve = shot.shot.transition === "dissolve";
    const tailBefore = isDissolve ? (await before)?.tail : undefined;
    return limit(async () => {
      check();
      const sources = sourcesOf(shot.shot);
      const panels: FilmShot["panels"] = [];
      for (const source of sources) {
        const wanted = { follow, index, notes, parts, shot, size, tail };
        panels.push(await panelOf(context, wanted, source, sources.length));
      }
      const { look, speed, transition } = shot.shot;
      const content = {
        ...SIZES[size],
        bars: plan.bars,
        frames: shot.end - shot.start,
        look,
        panels,
        speed,
        transition,
        ...(tailBefore && { tailBefore }),
      };
      const name = partName({ VERSION, ...content, tail });
      const file = path.join(target, `${name}.mp4`);
      const tailFile = tail > 0 ? path.join(target, `${name}-tail.mp4`) : undefined;
      // The tail is put in its place first, so the shot itself is only there when both are.
      if (!(await isReady(file)) || (tailFile && !(await isReady(tailFile)))) {
        await worker.ask(FILM_SHOT, {
          ...content,
          cache: cacheFolder(folder),
          ...(tailFile && { tail: { frames: tail, target: tailFile } }),
          target: file,
        });
      }
      done += 1;
      report(done / timeline.shots.length);
      return { file, tail: tailFile };
    }).catch((error: unknown) => {
      const reason = error instanceof Error ? error.message : String(error);
      throw new Error(`Shot ${shot.shot.id}: ${reason}`, { cause: error });
    });
  };

  const drawn: Promise<DrawnShot>[] = [];
  for (const [index, shot] of timeline.shots.entries()) {
    drawn.push(draw(shot, index, drawn[index - 1]));
  }
  const results = await Promise.allSettled(drawn);
  const failed = results.find((result) => result.status === "rejected");
  if (failed) {
    throw failed.reason;
  }
  return { files: (await Promise.all(drawn)).map(({ file }) => file), notes };
};

const mixSound = async (
  { folder, worker }: RenderContext,
  { songs }: FilmParts,
  { cues, frames, music }: Timeline,
): Promise<string> => {
  const content = {
    cues,
    music: music.map(({ song, ...part }) => {
      const found = songs.find(({ short }) => short === song);
      if (!found) {
        throw new Error(`There is no song ${song}`);
      }
      return { ...part, file: songFile(folder, found.value.id) };
    }),
    seconds: frames / FILM_RATE,
  };
  const target = path.join(
    filmPartFolder(folder),
    `${partName({ SOUND_VERSION, ...content })}.wav`,
  );
  if (!(await isReady(target))) {
    await withWorkFolder(cacheFolder(folder), (work) =>
      worker.ask(MIX_FILM, { ...content, target, work }),
    );
  }
  return target;
};

export interface Output {
  hasText: boolean;
  quality: JoinFilm["quality"];
  target: string;
}

const PHONE_HEIGHT = 720;
/** Joining takes about so much of the whole time. */
const DRAWING_PART = 0.9;

/** Makes the video of a plan, once for each wanted output, and returns what one should know about it. */
export const renderFilm = async (
  context: RenderContext,
  parts: FilmParts,
  { outputs, plan, size }: { outputs: readonly Output[]; plan: FilmPlan; size: RenderSize },
  progress: Progress,
): Promise<string[]> => {
  const { folder, worker } = context;
  const timeline = toTimeline(plan, parts.facts.songs);
  const { files, notes } = await drawShots(
    context,
    parts,
    { plan, size, timeline },
    {
      ...progress,
      report: (part) => {
        progress.report(part * DRAWING_PART);
      },
    },
  );
  const sound = await mixSound(context, parts, timeline);
  const text = toFilmText(timeline, parts.names);
  const isMusicLast = timeline.music.at(-1)?.end === "fade";
  for (const [index, { hasText, quality, target }] of outputs.entries()) {
    progress.check();
    await worker.ask(JOIN_FILM, {
      cache: cacheFolder(folder),
      fadeOut: isMusicLast ? 1 : 0,
      frames: timeline.frames,
      height: quality === "phone" ? PHONE_HEIGHT : SIZES[size].height,
      quality,
      shots: files,
      sound,
      target,
      ...(hasText && text !== undefined && { text }),
    });
    progress.report(DRAWING_PART + ((1 - DRAWING_PART) * (index + 1)) / outputs.length);
  }
  await trimPreviews(filmPartFolder(folder), MOST_PART_BYTES);
  return notes;
};
