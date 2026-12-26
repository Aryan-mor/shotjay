import type { Connection, Database } from "../database";
import { DEFAULT_LANGUAGES, type Language } from "../speech/languages";
import { library } from "./table";

const ONLY_ROW = 1;

export const readIsPaused = (db: Database): boolean =>
  db.select().from(library).get()?.isPaused ?? false;

export const saveIsPaused = (db: Database, isPaused: boolean): void => {
  db.insert(library)
    .values({ id: ONLY_ROW, isPaused })
    .onConflictDoUpdate({ set: { isPaused }, target: library.id })
    .run();
};

export const readLanguages = (db: Database): readonly Language[] =>
  db.select().from(library).get()?.languages ?? DEFAULT_LANGUAGES;

export const saveLanguages = (db: Database, languages: Language[]): void => {
  db.insert(library)
    .values({ id: ONLY_ROW, isPaused: false, languages })
    .onConflictDoUpdate({ set: { languages }, target: library.id })
    .run();
};

export const readAreFacesOff = (db: Connection): boolean =>
  db.select().from(library).get()?.areFacesOff ?? false;

export const saveAreFacesOff = (db: Connection, areFacesOff: boolean): void => {
  db.insert(library)
    .values({ areFacesOff, id: ONLY_ROW, isPaused: false })
    .onConflictDoUpdate({ set: { areFacesOff }, target: library.id })
    .run();
};
