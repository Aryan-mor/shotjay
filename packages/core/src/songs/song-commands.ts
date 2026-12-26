import { rm } from "node:fs/promises";
import { z } from "zod";
import { findPlan, listFilms } from "@packages/db/films/query";
import { deleteSong, listSongs } from "@packages/db/songs/query";
import { songIdSchema } from "@packages/db/songs/song-schema";
import { defineCommand } from "../define-command";
import { FIND_SONGS } from "../indexing/tasks";
import { songFile } from "../library/library-paths";
import { addSongFile, addSongLink } from "./add-song";

const MOST_FOUND = 10;
const LONGEST_SEARCH = 200;

export const SONG_COMMANDS = {
  "songs.add-file": defineCommand({
    // An agent could read any sound of the computer with it.
    agents: false,
    description: "Copy the sound of a file into the library, to use it in films.",
    effect: "write",
    input: z.object({ file: z.string().min(1) }),
    run: (context, { file }) => addSongFile(context, file),
  }),
  "songs.add-link": defineCommand({
    agents: true,
    description: "Download the sound of a YouTube video into the library, to use it in films.",
    effect: "write",
    input: z.object({ link: z.string().min(1) }),
    run: (context, { link }) => addSongLink(context, link),
  }),
  "songs.delete": defineCommand({
    agents: false,
    description: "Delete a song from the library. Finished films stay.",
    effect: "delete",
    input: z.object({ id: songIdSchema }),
    run: async ({ db, folder }, { id }) => {
      const film = listFilms(db).find((one) =>
        [...one.songs, ...(findPlan(db, one.id)?.cast.songs ?? [])].includes(id),
      );
      if (film) {
        throw new Error(`The film "${film.name}" uses this song`);
      }
      deleteSong(db, id);
      await rm(songFile(folder, id), { force: true });
    },
  }),
  "songs.find": defineCommand({
    agents: true,
    description: "Search YouTube for songs. Returns titles, lengths in seconds and links.",
    effect: "read",
    input: z.object({
      count: z.number().int().positive().max(MOST_FOUND).default(5),
      words: z.string().trim().min(1).max(LONGEST_SEARCH),
    }),
    run: ({ worker }, input) => worker.ask(FIND_SONGS, input),
  }),
  "songs.list": defineCommand({
    agents: true,
    description: "List the songs in the library, the newest first, with their length and tempo.",
    effect: "read",
    input: z.object({}),
    run: ({ db }) =>
      listSongs(db).map(({ createdAt, duration, id, link, origin, tempo, title }) => ({
        createdAt,
        duration,
        id,
        link,
        origin,
        tempo,
        title,
      })),
  }),
};
