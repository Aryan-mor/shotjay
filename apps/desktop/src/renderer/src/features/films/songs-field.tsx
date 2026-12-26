import { Music } from "lucide-react";
import { useState } from "react";
import { loadCommand, showProblem, useAction } from "@/lib/commands";
import { formatLength } from "@/lib/format";
import { Button } from "@packages/ui/components/button";
import { Checkbox } from "@packages/ui/components/checkbox";
import { Label } from "@packages/ui/components/label";
import { Switch } from "@packages/ui/components/switch";
import type { Film, SaveFilm, Song } from "./film-types";
import { YouTubeField } from "./youtube-field";

interface SongsFieldProps {
  film: Film;
  save: SaveFilm;
  songs: readonly Song[];
}

const YOUTUBE_ID = "film-uses-youtube";

export const SongsField = ({ film, save, songs }: SongsFieldProps) => {
  const [isAdding, setAdding] = useState(false);
  const run = useAction();
  const chosen = film.songs.map(({ id }) => id);

  /** A song that was just added is also chosen. */
  const add = async (getId: () => Promise<Song["id"] | undefined>): Promise<void> => {
    setAdding(true);
    try {
      const id = await getId();
      if (id) {
        await run("films.save", { id: film.id, songs: [...new Set([...chosen, id])] });
      }
    } catch (error) {
      showProblem(error);
    }
    setAdding(false);
  };

  const addFile = async (): Promise<Song["id"] | undefined> => {
    const file = await window.shotjay.library.chooseSong();
    return file === undefined ? undefined : loadCommand("songs.add-file", { file });
  };

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-medium">Music</h2>
      {songs.length > 0 ? (
        <div className="max-h-56 space-y-1 overflow-y-auto p-0.5">
          {songs.map(({ duration, id, tempo, title }) => (
            <Label className="flex items-center gap-3 py-1 font-normal" key={id}>
              <Checkbox
                checked={chosen.includes(id)}
                onCheckedChange={(checked) => {
                  const others = chosen.filter((one) => one !== id);
                  save({ songs: checked === true ? [...others, id] : others });
                }}
              />
              <bdi className="min-w-0 truncate leading-normal">{title}</bdi>
              <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                {formatLength(duration)} · {Math.round(tempo)} beats a minute
              </span>
            </Label>
          ))}
        </div>
      ) : null}
      <div className="flex items-center gap-2">
        <Switch
          checked={film.usesYouTube}
          id={YOUTUBE_ID}
          onCheckedChange={(usesYouTube) => {
            save({ usesYouTube });
          }}
        />
        <Label htmlFor={YOUTUBE_ID}>Find a song on YouTube when none is chosen</Label>
      </div>
      <div className="flex flex-wrap items-start gap-2">
        <Button
          disabled={isAdding}
          onClick={() => {
            void add(addFile);
          }}
          type="button"
          variant="outline"
        >
          <Music />
          Your own file
        </Button>
        <YouTubeField
          isBusy={isAdding}
          onAdd={(link) => {
            void add(() => loadCommand("songs.add-link", { link }));
          }}
        />
      </div>
      <p className="text-sm text-muted-foreground" role="status">
        {isAdding
          ? "Getting the song and listening for its beat…"
          : "You need the right to use a song from YouTube, above all when you publish the film."}
      </p>
    </section>
  );
};
