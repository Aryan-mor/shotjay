import { and, eq, gt, inArray, lt, sql } from "drizzle-orm";
import type { Connection } from "../database";
import { millisecondsSchema, type FileId, type Milliseconds } from "../files/file-schema";
import { moments } from "../moments/table";
import { joinWords } from "./languages";
import type { Language, Sentence } from "./speech-schema";
import { speech, speechMarks } from "./table";

export type SpokenSentence = typeof speech.$inferSelect;
export type SpeechMark = typeof speechMarks.$inferSelect;

/** Gives a text the form in which it is compared, as typed words get it. */
export type Uniform = (text: string) => string;

type NewSentence = Omit<SpokenSentence, "fileId" | "id">;

const insertSentence = (
  db: Connection,
  fileId: FileId,
  sentence: NewSentence,
  uniform: Uniform,
): void => {
  const { id } = db
    .insert(speech)
    .values({ ...sentence, fileId })
    .returning({ id: speech.id })
    .get();
  db.run(sql`insert into speech_text (rowid, text) values (${id}, ${uniform(sentence.text)})`);
};

const toMilliseconds = (seconds: number): Milliseconds =>
  millisecondsSchema.parse(Math.round(seconds * 1000));

const toRow = ({ language, words }: Sentence): NewSentence => ({
  end: toMilliseconds(words.at(-1)?.end ?? 0),
  isConfirmed: false,
  language,
  start: toMilliseconds(words.at(0)?.start ?? 0),
  text: joinWords(words, language),
  words,
});

/** Removes the sentences whose middle lies in this stretch. */
const removeStretch = (
  db: Connection,
  fileId: FileId,
  { end, start }: { end: Milliseconds; start: Milliseconds },
): void => {
  const middle = sql`(${speech.start} + ${speech.end}) / 2`;
  db.delete(speech)
    .where(and(eq(speech.fileId, fileId), sql`${middle} >= ${start}`, sql`${middle} <= ${end}`))
    .run();
};

/** Puts the text of the user in the place of what was heard there. */
const applyMark = (db: Connection, mark: SpeechMark, uniform: Uniform): void => {
  const { end, fileId, isConfirmed, language, start, text } = mark;
  removeStretch(db, fileId, mark);
  if (text !== "") {
    insertSentence(db, fileId, { end, isConfirmed, language, start, text, words: [] }, uniform);
  }
};

/** Puts the result of a new run in the place of the old one, and keeps what the user said. */
export const replaceSpeech = (
  db: Connection,
  fileId: FileId,
  sentences: readonly Sentence[],
  uniform: Uniform,
): void => {
  db.delete(speech).where(eq(speech.fileId, fileId)).run();
  for (const sentence of sentences) {
    insertSentence(db, fileId, toRow(sentence), uniform);
  }
  const marks = db.select().from(speechMarks).where(eq(speechMarks.fileId, fileId)).all();
  for (const mark of marks) {
    applyMark(db, mark, uniform);
  }
};

/** For a file whose content changed, so that times no longer fit. */
export const deleteSpeech = (db: Connection, fileId: FileId): void => {
  db.delete(speech).where(eq(speech.fileId, fileId)).run();
  db.delete(speechMarks).where(eq(speechMarks.fileId, fileId)).run();
};

export const findSentence = (db: Connection, id: number): SpokenSentence | undefined =>
  db.select().from(speech).where(eq(speech.id, id)).get();

/** What is said between two times of a file. */
export const listSpeech = (
  db: Connection,
  fileId: FileId,
  { end, start }: { end: Milliseconds; start: Milliseconds },
): SpokenSentence[] =>
  db
    .select()
    .from(speech)
    .where(and(eq(speech.fileId, fileId), lt(speech.start, end), gt(speech.end, start)))
    .orderBy(speech.start)
    .all();

/** Saves what the user says about one sentence. An empty text means that nothing was said. */
export const markSentence = (
  db: Connection,
  { end, fileId, start }: SpokenSentence,
  said: { isConfirmed: boolean; language: Language; text: string },
  uniform: Uniform,
): void => {
  const mark = { ...said, end, fileId, start };
  db.insert(speechMarks)
    .values(mark)
    .onConflictDoUpdate({
      set: { ...said, end },
      target: [speechMarks.fileId, speechMarks.start],
    })
    .run();
  applyMark(db, mark, uniform);
};

/** The ids of the sentences that fit a query of the full-text table, the best first. */
export const matchSentences = (db: Connection, match: string, limit: number): number[] =>
  db
    .all<{ id: number }>(
      sql`select rowid as id from speech_text where speech_text match ${match} order by rank limit ${limit}`,
    )
    .map(({ id }) => id);

/** Sentences with the moment in which they start. */
export const readSentences = (db: Connection, ids: readonly number[]) =>
  db
    .select({
      id: speech.id,
      momentId: moments.id,
      start: speech.start,
      text: speech.text,
    })
    .from(speech)
    .innerJoin(
      moments,
      and(
        eq(moments.fileId, speech.fileId),
        sql`${speech.start} >= ${moments.start}`,
        sql`${speech.start} < ${moments.end}`,
      ),
    )
    .where(inArray(speech.id, [...ids]))
    .all();
