import { desc, eq, inArray } from "drizzle-orm";
import type { Connection } from "../database";
import type { SongId } from "./song-schema";
import { songs, type Song } from "./table";

export const listSongs = (db: Connection): Song[] =>
  db.select().from(songs).orderBy(desc(songs.createdAt)).all();

/** In the order of the ids. A song that was deleted is left out. */
export const findSongs = (db: Connection, ids: readonly SongId[]): Song[] => {
  const found = db
    .select()
    .from(songs)
    .where(inArray(songs.id, [...ids]))
    .all();
  return ids.flatMap((id) => found.find((song) => song.id === id) ?? []);
};

export const findSongByLink = (db: Connection, link: string): Song | undefined =>
  db.select().from(songs).where(eq(songs.link, link)).get();

export const insertSong = (db: Connection, song: Song): void => {
  db.insert(songs).values(song).run();
};

export const deleteSong = (db: Connection, id: SongId): void => {
  db.delete(songs).where(eq(songs.id, id)).run();
};
