import type { SourceSummary } from "@/features/library/source-summary";
import { formatLength } from "@/lib/format";
import { GENRES, RECIPES } from "@packages/film/recipes/recipes";
import { Input } from "@packages/ui/components/input";
import { Label } from "@packages/ui/components/label";
import { RadioGroup, RadioGroupItem } from "@packages/ui/components/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@packages/ui/components/select";
import { Textarea } from "@packages/ui/components/textarea";
import type { Film, PersonName, SaveFilm, Song } from "./film-types";
import { FoldersField } from "./folders-field";
import { PeopleField } from "./people-field";
import { SongsField } from "./songs-field";

const LENGTHS = [15, 30, 45, 60, 90, 120, 180, 240, 300, 600];

interface FilmFormProps {
  film: Film;
  names: readonly PersonName[];
  save: SaveFilm;
  songs: readonly Song[];
  sources: readonly SourceSummary[];
}

const GenreField = ({ film: { genre }, save }: Pick<FilmFormProps, "film" | "save">) => (
  <section className="space-y-2">
    <h2 className="text-sm font-medium" id="genre-heading">
      Genre
    </h2>
    <RadioGroup
      aria-labelledby="genre-heading"
      className="grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-2"
      onValueChange={(value) => {
        const chosen = GENRES.find((one) => one === value);
        save({ genre: chosen });
      }}
      value={genre}
    >
      {GENRES.map((one) => (
        <Label
          className="flex items-start gap-3 rounded-lg bg-card p-3 font-normal shadow-panel"
          key={one}
        >
          <RadioGroupItem className="mt-0.5" value={one} />
          <span className="space-y-1">
            <span className="block font-medium">{RECIPES[one].title}</span>
            <span className="block text-sm text-muted-foreground">{RECIPES[one].summary}</span>
          </span>
        </Label>
      ))}
    </RadioGroup>
  </section>
);

const LengthField = ({ film: { seconds }, save }: Pick<FilmFormProps, "film" | "save">) => (
  <Select
    onValueChange={(value) => {
      save({ seconds: Number(value) });
    }}
    value={String(seconds)}
  >
    <SelectTrigger aria-label="Length" className="w-32">
      <SelectValue />
    </SelectTrigger>
    <SelectContent>
      {[...new Set([...LENGTHS, seconds])]
        .toSorted((one, other) => one - other)
        .map((length) => (
          <SelectItem key={length} value={String(length)}>
            {formatLength(length * 1000)}
          </SelectItem>
        ))}
    </SelectContent>
  </Select>
);

export const FilmForm = ({ film, names, save, songs, sources }: FilmFormProps) => (
  <>
    <div className="flex gap-2">
      <Input
        aria-label="Name of the film"
        defaultValue={film.name}
        dir="auto"
        onBlur={({ target }) => {
          if (target.value.trim() !== film.name) {
            save({ name: target.value });
          }
        }}
      />
      <LengthField film={film} save={save} />
    </div>
    <GenreField film={film} save={save} />
    <PeopleField chosen={film.people} names={names} save={save} />
    <SongsField film={film} save={save} songs={songs} />
    <FoldersField chosen={film.folders} save={save} sources={sources} />
    <div className="space-y-2">
      <Label htmlFor="film-wish">Your wish</Label>
      <Textarea
        defaultValue={film.wish}
        dir="auto"
        id="film-wish"
        onBlur={({ target }) => {
          if (target.value.trim() !== film.wish) {
            save({ wish: target.value });
          }
        }}
        placeholder="For example: slow and romantic, from the morning to the dance"
      />
    </div>
  </>
);
