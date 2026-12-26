import {
  and,
  asc,
  countDistinct,
  desc,
  eq,
  exists,
  gt,
  inArray,
  isNull,
  ne,
  or,
  sql,
} from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { correctedDate, isDateCorrected } from "../cameras/corrected-date";
import { countWhere } from "../count-where";
import type { Connection } from "../database";
import type { PersonId } from "../faces/face-schema";
import { faces } from "../faces/table";
import { effectiveProfile, ofFileFolder } from "../files/effective-profile";
import {
  millisecondsSchema,
  type FileId,
  type MediaKind,
  type Milliseconds,
} from "../files/file-schema";
import { files } from "../files/table";
import { applyMarks } from "../marks/query";
import type { SourceId } from "../sources/source-id";
import { folderColors, sources } from "../sources/table";
import { effectiveLabel, strongestFirst } from "./effective-label";
import { labelsSchema, type Labels } from "./label-schema";
import { LABEL_GROUPS, NO_LABEL, type LabelGroup, type LabelSource } from "./labels";
import { momentIdSchema, type MomentId, type PictureSet, type Scores } from "./moment-schema";
import { frames, labels, moments, type Moment } from "./table";

export interface NewMoment {
  end: Milliseconds;
  /** The times of the thumbnails. */
  pictures: readonly Milliseconds[];
  /** Known at once for a photo. A video gets them from the detail pass. */
  scores: null | Scores;
  start: Milliseconds;
}

/** Puts the result of a new split in the place of the old one, and keeps what the user said. */
export const replaceMoments = (
  db: Connection,
  fileId: FileId,
  pictureSet: PictureSet,
  found: readonly NewMoment[],
): void => {
  db.delete(moments).where(eq(moments.fileId, fileId)).run();
  for (const { end, pictures, scores, start } of found) {
    const id = momentIdSchema.parse(randomUUID());
    db.insert(moments)
      .values({ ...scores, end, fileId, id, pictureSet, start })
      .run();
    db.insert(frames)
      .values(pictures.map((at) => ({ at, momentId: id })))
      .run();
  }
  applyMarks(db, fileId);
};

export const listFileMoments = (db: Connection, fileId: FileId): Moment[] =>
  db.select().from(moments).where(eq(moments.fileId, fileId)).orderBy(moments.start).all();

export const saveScores = (db: Connection, id: MomentId, scores: Scores): void => {
  db.update(moments).set(scores).where(eq(moments.id, id)).run();
};

export const findMoment = (db: Connection, id: MomentId): Moment | undefined =>
  db.select().from(moments).where(eq(moments.id, id)).get();

/** From the start of the file to the end of its last moment. */
export const findFileStretch = (
  db: Connection,
  fileId: FileId,
): Pick<Moment, "end" | "start"> | undefined => {
  const last = db
    .select({ end: moments.end })
    .from(moments)
    .where(eq(moments.fileId, fileId))
    .orderBy(desc(moments.end))
    .get();
  return last && { end: last.end, start: millisecondsSchema.parse(0) };
};

/** The folders with pictures of a file that are in use. */
export const listPictureSets = (db: Connection, fileId: FileId): PictureSet[] =>
  db
    .selectDistinct({ pictureSet: moments.pictureSet })
    .from(moments)
    .where(eq(moments.fileId, fileId))
    .all()
    .map(({ pictureSet }) => pictureSet);

export const MOMENT_ORDERS = ["best", "place"] as const;

export interface MomentFilter extends Labels {
  /** With all folders inside it. Without a folder, the whole source. */
  folder?: string | undefined;
  /** In one of these folders, with all folders inside them. */
  folders?: readonly string[] | undefined;
  /** The first day, as 2024-05-01 in the time of this computer. Leaves out files without a date. */
  from?: string | undefined;
  kind?: MediaKind | undefined;
  /** Leaves out moments that were measured and are worse. */
  minQuality?: number | undefined;
  onlyFavorites?: boolean | undefined;
  /** Only the hidden ones. Without it, they are left out. */
  onlyHidden?: boolean | undefined;
  /** All of them are in the moment. */
  people?: readonly PersonId[] | undefined;
  sourceId?: SourceId | undefined;
  /** The last day, which counts too. */
  to?: string | undefined;
}

const isInFolder = (folder: string) =>
  or(
    eq(files.folder, folder),
    sql`substr(${files.folder}, 1, ${folder.length + 1}) = ${`${folder}/`}`,
  );

const hasLabels = (wanted: Labels) =>
  LABEL_GROUPS.map((group) => wanted[group] && eq(effectiveLabel(group), wanted[group]));

const hasPeople = (db: Connection, wanted: readonly PersonId[]) =>
  wanted.map((person) =>
    exists(
      db
        .select({ id: faces.id })
        .from(faces)
        .where(
          and(
            eq(faces.fileId, moments.fileId),
            eq(faces.personId, person),
            sql`${faces.at} between ${moments.start} and ${moments.end}`,
          ),
        ),
    ),
  );

const startOfDay = (day: string, daysLater = 0): number => {
  const date = new Date(`${day}T00:00`);
  date.setDate(date.getDate() + daysLater);
  return date.getTime();
};

const fits = (
  db: Connection,
  {
    folder,
    folders = [],
    from,
    kind,
    minQuality,
    onlyFavorites,
    onlyHidden = false,
    people = [],
    sourceId,
    to,
    ...wanted
  }: MomentFilter,
) =>
  and(
    eq(moments.isHidden, onlyHidden),
    onlyFavorites ? eq(moments.isFavorite, true) : undefined,
    ...hasPeople(db, people),
    ...hasLabels(wanted),
    sourceId && eq(files.sourceId, sourceId),
    folder ? isInFolder(folder) : undefined,
    folders.length > 0 ? or(...folders.map(isInFolder)) : undefined,
    kind && eq(files.kind, kind),
    from ? sql`${correctedDate} >= ${startOfDay(from)}` : undefined,
    to ? sql`${correctedDate} < ${startOfDay(to, 1)}` : undefined,
    minQuality === undefined
      ? undefined
      : or(isNull(moments.quality), gt(moments.quality, minQuality)),
  );

const byPlace = [sources.createdAt, files.folder, files.name, moments.start] as const;

/** All fitting moments in their order. Only the ids, so that a screen can keep its place in them. */
export const findMoments = (
  db: Connection,
  { order, ...filter }: MomentFilter & { order: (typeof MOMENT_ORDERS)[number] },
): MomentId[] =>
  db
    .select({ id: moments.id })
    .from(moments)
    .innerJoin(files, eq(files.id, moments.fileId))
    .innerJoin(sources, eq(sources.id, files.sourceId))
    .where(fits(db, filter))
    .orderBy(
      ...(order === "best" ? [sql`${moments.quality} desc nulls last`, ...byPlace] : byPlace),
    )
    .all()
    .map(({ id }) => id);

/** All fitting moments with what the search needs to compare them. */
export const listCandidates = (db: Connection, filter: MomentFilter) =>
  db
    .select({
      camera: files.camera,
      fileId: moments.fileId,
      folder: files.folder,
      id: moments.id,
      name: files.name,
      quality: moments.quality,
    })
    .from(moments)
    .innerJoin(files, eq(files.id, moments.fileId))
    .where(fits(db, filter))
    .all();

export type Candidate = ReturnType<typeof listCandidates>[number];

/** The files that a date leaves out because they have none. */
const countUndated = (db: Connection, { from, to, ...others }: MomentFilter): number => {
  if (!from && !to) {
    return 0;
  }
  const found = db
    .select({ count: countDistinct(moments.fileId) })
    .from(moments)
    .innerJoin(files, eq(files.id, moments.fileId))
    .where(and(fits(db, others), isNull(files.capturedAt)))
    .get();
  return found?.count ?? 0;
};

export const countMoments = (db: Connection, filter: MomentFilter) => {
  const counted = db
    .select({
      measured: countWhere(sql`${moments.quality} is not null`),
      total: countWhere(sql`1`),
    })
    .from(moments)
    .innerJoin(files, eq(files.id, moments.fileId))
    .where(fits(db, filter))
    .get() ?? { measured: 0, total: 0 };
  return { ...counted, undated: countUndated(db, filter) };
};

/** What at least one moment has, to offer only filters that can find something. */
export const findUsedFilters = (db: Connection) => {
  const isUsed = (column: (typeof moments)["isFavorite" | "isHidden"]): boolean =>
    db.select({ id: moments.id }).from(moments).where(eq(column, true)).limit(1).get() !==
    undefined;
  return {
    groups: db
      .selectDistinct({ group: labels.group })
      .from(labels)
      .where(ne(labels.value, NO_LABEL))
      .all()
      .map(({ group }) => group),
    hasFavorites: isUsed(moments.isFavorite),
    hasHidden: isUsed(moments.isHidden),
  };
};

/** The labels that count for each moment, and who said so. */
const readLabels = (db: Connection, ids: readonly MomentId[]) => {
  const found = db
    .select()
    .from(labels)
    .where(inArray(labels.momentId, [...ids]))
    .orderBy(asc(strongestFirst))
    .all();
  const byMoment = Map.groupBy(found, ({ momentId }) => momentId);
  return (id: MomentId) => {
    const own = byMoment.get(id) ?? [];
    const strongest = LABEL_GROUPS.flatMap(
      (group) => own.find((label) => label.group === group) ?? [],
    );
    /** A group with a source and without a label: somebody said that no label fits. */
    const labelSources: Partial<Record<LabelGroup, LabelSource>> = Object.fromEntries(
      strongest.map(({ group, source }) => [group, source]),
    );
    return {
      labels: labelsSchema.parse(
        Object.fromEntries(
          strongest
            .filter(({ value }) => value !== NO_LABEL)
            .map(({ group, value }) => [group, value]),
        ),
      ),
      labelSources,
    };
  };
};

export const readMoments = (db: Connection, ids: readonly MomentId[]) => {
  const pictures = db
    .select({
      at: frames.at,
      hasVector: sql<boolean>`${frames.vector} is not null`.mapWith(Boolean),
      momentId: frames.momentId,
    })
    .from(frames)
    .where(inArray(frames.momentId, [...ids]))
    .orderBy(frames.at)
    .all();
  const labelsOf = readLabels(db, ids);
  return db
    .select({
      bestEnd: moments.bestEnd,
      bestStart: moments.bestStart,
      camera: files.camera,
      capturedAt: correctedDate,
      end: moments.end,
      fileId: moments.fileId,
      flicker: moments.flicker,
      folder: files.folder,
      height: files.height,
      id: moments.id,
      isDateCorrected,
      isFavorite: moments.isFavorite,
      isHidden: moments.isHidden,
      kind: files.kind,
      light: moments.light,
      loudness: moments.loudness,
      name: files.name,
      pictureSet: moments.pictureSet,
      profile: effectiveProfile,
      quality: moments.quality,
      root: sources.path,
      shake: moments.shake,
      sharpness: moments.sharpness,
      start: moments.start,
      width: files.width,
    })
    .from(moments)
    .innerJoin(files, eq(files.id, moments.fileId))
    .innerJoin(sources, eq(sources.id, files.sourceId))
    .leftJoin(folderColors, ofFileFolder)
    .where(inArray(moments.id, [...ids]))
    .all()
    .map((moment) => {
      const own = pictures.filter(({ momentId }) => momentId === moment.id);
      return {
        ...moment,
        /** Others that look like it can be found. */
        isSearchable: own.some(({ hasVector }) => hasVector),
        ...labelsOf(moment.id),
        pictures: own.map(({ at }) => at),
      };
    });
};

export type MomentDetails = ReturnType<typeof readMoments>[number];
