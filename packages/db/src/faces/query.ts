import { and, between, count, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import type { Connection } from "../database";
import type { FileId, Milliseconds } from "../files/file-schema";
import { files } from "../files/table";
import { moments } from "../moments/table";
import { personIdSchema, type FaceId, type NewFace, type PersonId } from "./face-schema";
import { isMarkOf, isSameFace, listMarks, type FaceMark, type FaceRow } from "./marks";
import { faceMarks, faces, people } from "./table";

/** Inside the limit of SQLite for the values of one statement. */
const ROWS_AT_ONCE = 500;

const inParts = <Item>(items: readonly Item[]): Item[][] =>
  Array.from({ length: Math.ceil(items.length / ROWS_AT_ONCE) }, (_, part) =>
    items.slice(part * ROWS_AT_ONCE, (part + 1) * ROWS_AT_ONCE),
  );

const listNamedFaces = (db: Connection, fileId: FileId) =>
  db
    .select({
      at: faces.at,
      height: faces.height,
      isConfirmed: faces.isConfirmed,
      personId: people.id,
      vector: faces.vector,
      width: faces.width,
      x: faces.x,
      y: faces.y,
    })
    .from(faces)
    .innerJoin(people, eq(people.id, faces.personId))
    .where(and(eq(faces.fileId, fileId), ne(people.name, "")))
    .all();

const nearestFirst = <Item extends { at: number }>(items: readonly Item[], at: number): Item[] =>
  items.toSorted((one, other) => Math.abs(one.at - at) - Math.abs(other.at - at));

type IsAlike = (one: Uint8Array, other: Uint8Array) => boolean;

/**
 * Whether what was said about a person also fits a new face. A moved picture can show someone else,
 * so there the face must look like the one it was said about.
 */
const stillFits = (
  mark: FaceMark,
  face: NewFace & { at: Milliseconds },
  isAlike: IsAlike,
): boolean => mark.at === face.at || !mark.vector || isAlike(mark.vector, face.vector);

/**
 * Puts the faces of a new run in the place of the old ones, with what the user said about them. A
 * face with a name keeps it, also without a mark: naming a group leaves none. Only when it looks
 * alike (`isAlike`), because after a cut someone else can be in the same place.
 */
export const replaceFaces = (
  db: Connection,
  fileId: FileId,
  found: readonly (NewFace & { at: Milliseconds })[],
  isAlike: IsAlike,
): void => {
  const named = listNamedFaces(db, fileId);
  db.delete(faces).where(eq(faces.fileId, fileId)).run();
  const marks = listMarks(db, fileId);
  for (const face of found) {
    const own = nearestFirst(
      marks.filter((mark) => isMarkOf(mark, face)),
      face.at,
    );
    const said = own.find((mark) => mark.isPerson && stillFits(mark, face, isAlike));
    const before = nearestFirst(named, face.at).find(
      (old) =>
        isSameFace(old, face) &&
        isAlike(old.vector, face.vector) &&
        !own.some((mark) => !mark.isPerson && mark.personId === old.personId),
    );
    db.insert(faces)
      .values({
        ...face,
        fileId,
        isConfirmed: Boolean(said) || Boolean(before?.isConfirmed),
        personId: said?.personId ?? before?.personId ?? null,
      })
      .run();
  }
};

export const listUngroupedFaces = (db: Connection, fileId?: FileId): FaceRow[] =>
  db
    .select()
    .from(faces)
    .where(and(isNull(faces.personId), fileId ? eq(faces.fileId, fileId) : undefined))
    .all();

export const listFileFaces = (db: Connection, fileId: FileId): FaceRow[] =>
  db.select().from(faces).where(eq(faces.fileId, fileId)).all();

export const listGroupedFaces = (db: Connection) =>
  db
    .select({
      at: faces.at,
      fileId: faces.fileId,
      id: faces.id,
      isConfirmed: faces.isConfirmed,
      isHidden: people.isHidden,
      name: people.name,
      personId: people.id,
      vector: faces.vector,
    })
    .from(faces)
    .innerJoin(people, eq(people.id, faces.personId))
    .all();

export const createPerson = (db: Connection): PersonId => {
  const id = personIdSchema.parse(randomUUID());
  db.insert(people).values({ id }).run();
  return id;
};

/** The person with this id, made now when there is none. */
export const ensurePerson = (db: Connection, id: PersonId): void => {
  db.insert(people).values({ id }).onConflictDoNothing().run();
};

export const findPerson = (db: Connection, id: PersonId) =>
  db.select().from(people).where(eq(people.id, id)).get();

export const savePerson = (
  db: Connection,
  id: PersonId,
  changes: { isHidden?: boolean | undefined; name?: string | undefined },
): void => {
  db.update(people).set(changes).where(eq(people.id, id)).run();
};

export const assignFaces = (
  db: Connection,
  ids: readonly FaceId[],
  personId: null | PersonId,
  isConfirmed?: boolean,
): void => {
  for (const part of inParts(ids)) {
    db.update(faces)
      .set({ personId, ...(isConfirmed !== undefined && { isConfirmed }) })
      .where(inArray(faces.id, part))
      .run();
  }
};

export const findFaces = (db: Connection, ids: readonly FaceId[]): FaceRow[] =>
  inParts(ids).flatMap((part) => db.select().from(faces).where(inArray(faces.id, part)).all());

export const listPersonFaces = (db: Connection, id: PersonId): FaceRow[] =>
  db.select().from(faces).where(eq(faces.personId, id)).orderBy(faces.fileId, faces.at).all();

/**
 * A join says that the faces of these people are one person, so nothing said before stays against
 * it. A mark is about the face nearest to it in time, so one about another face stays.
 */
export const removeRejections = (db: Connection, personIds: readonly PersonId[]): void => {
  const rejections = listMarks(db).filter(
    ({ isPerson, personId }) => !isPerson && personIds.includes(personId),
  );
  for (const mark of rejections) {
    const about = listFileFaces(db, mark.fileId).filter((face) => isMarkOf(mark, face));
    const [nearest] = nearestFirst(about, mark.at);
    if (nearest?.personId && personIds.includes(nearest.personId)) {
      db.delete(faceMarks)
        .where(
          and(
            eq(faceMarks.fileId, mark.fileId),
            eq(faceMarks.at, mark.at),
            eq(faceMarks.x, mark.x),
            eq(faceMarks.y, mark.y),
            eq(faceMarks.personId, mark.personId),
          ),
        )
        .run();
    }
  }
};

/** Moves everything of one person to another, and removes the empty one. */
export const mergePeople = (db: Connection, from: PersonId, into: PersonId): void => {
  db.update(faces).set({ personId: into }).where(eq(faces.personId, from)).run();
  // A mark that both have already would be there twice.
  db.run(sql`update or ignore ${faceMarks} set person_id = ${into} where person_id = ${from}`);
  db.delete(people).where(eq(people.id, from)).run();
};

/** A person without faces and without a name is nobody. */
export const removeEmptyPeople = (db: Connection): void => {
  db.delete(people)
    .where(
      and(
        eq(people.name, ""),
        sql`not exists (select 1 from ${faces} where ${faces.personId} = ${people.id})`,
      ),
    )
    .run();
};

/** Who is in a picture from these moments, most faces first. The best face stands for each one. */
export const listPeople = (db: Connection) =>
  db
    .select({
      // SQLite takes the other columns from the row that has the highest value.
      best: sql<number>`max(${faces.side} * ${faces.score} * min(${faces.sharpness} + 1, 100))`,
      coverFace: faces.id,
      coverFile: faces.fileId,
      faces: count(),
      id: people.id,
      isHidden: people.isHidden,
      name: people.name,
    })
    .from(people)
    .innerJoin(faces, eq(faces.personId, people.id))
    .groupBy(people.id)
    .orderBy(sql`count(*) desc`)
    .all()
    .map(({ best: _best, ...person }) => person);

export const listNamedPeople = (db: Connection) =>
  db
    .select({ id: people.id, name: people.name })
    .from(people)
    .where(sql`${people.name} <> ''`)
    .orderBy(people.name)
    .all();

/** The people in the pictures of one stretch of a file. */
export const listPeopleIn = (
  db: Connection,
  fileId: FileId,
  { end, start }: { end: Milliseconds; start: Milliseconds },
) =>
  db
    .selectDistinct({ id: people.id, name: people.name })
    .from(faces)
    .innerJoin(people, eq(people.id, faces.personId))
    .where(and(eq(faces.fileId, fileId), between(faces.at, start, end)))
    .orderBy(people.name)
    .all();

/** How many moments a search for each person finds, so without the hidden ones. */
export const countMomentsOf = (db: Connection): Map<PersonId, number> => {
  // The last moment that starts before the face. A join over all of a long video takes too long.
  const moment = sql<string>`(select case when ${moments.isHidden} then null else ${moments.id} end from ${moments} where ${moments.fileId} = ${faces.fileId} and ${moments.start} <= ${faces.at} order by ${moments.start} desc limit 1)`;
  return new Map(
    db
      .select({ found: sql`count(distinct ${moment})`.mapWith(Number), personId: faces.personId })
      .from(faces)
      .groupBy(faces.personId)
      .all()
      .flatMap(({ found, personId }) => (personId ? [[personId, found] as const] : [])),
  );
};

/** Everything about faces, and the files that had any, for their pictures. */
export const deleteAllFaces = (db: Connection): FileId[] => {
  const withFaces = db.selectDistinct({ id: faces.fileId }).from(faces).all();
  db.delete(faces).run();
  db.delete(faceMarks).run();
  db.delete(people).run();
  return withFaces.map(({ id }) => id);
};

export const deleteFileFaces = (db: Connection, fileId: FileId): void => {
  db.delete(faces).where(eq(faces.fileId, fileId)).run();
};

/** The files that have faces, to know whose pictures are still needed. */
export const listFaceIds = (db: Connection, fileId: FileId): FaceId[] =>
  db
    .select({ id: faces.id })
    .from(faces)
    .innerJoin(files, eq(files.id, faces.fileId))
    .where(eq(faces.fileId, fileId))
    .all()
    .map(({ id }) => id);
