import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import type { FolderSummary, SourceSummary } from "@/features/library/source-summary";
import { GROUP_TEXTS, LABEL_TEXTS } from "@/features/marks/label-texts";
import { SEARCH } from "@/sections";
import type { CommandOutput } from "@packages/core/commands";
import { LABELS } from "@packages/db/moments/labels";
import { Input } from "@packages/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@packages/ui/components/select";
import { isSearch, toMomentFilter, type MomentFilter } from "./moment-filter";

interface Choice {
  change: MomentFilter;
  text: string;
  /** Needed when two choices can have the same text. */
  key?: string;
}

interface FilterFieldProps {
  choices: readonly Choice[];
  filter: MomentFilter;
  name: string;
}

const KINDS: readonly Choice[] = [
  { change: { kind: undefined }, text: "Videos and photos" },
  { change: { kind: "video" }, text: "Videos" },
  { change: { kind: "photo" }, text: "Photos" },
];

const QUALITIES: readonly Choice[] = [
  { change: { minQuality: undefined }, text: "Any quality" },
  { change: { minQuality: 0.3 }, text: "Without poor ones" },
  { change: { minQuality: 0.7 }, text: "Only good ones" },
];

const MARKS: readonly Choice[] = [
  { change: { onlyFavorites: undefined, onlyHidden: undefined }, text: "All moments" },
  { change: { onlyFavorites: true, onlyHidden: undefined }, text: "Favorites" },
  { change: { onlyFavorites: undefined, onlyHidden: true }, text: "Hidden ones" },
];

const MOODS: readonly Choice[] = [
  { change: { mood: undefined }, text: "Any mood" },
  ...LABELS.mood.map((mood) => ({ change: { mood }, text: LABEL_TEXTS[mood] })),
];

const SHOTS: readonly Choice[] = [
  { change: { shot: undefined }, text: "Any shot size" },
  ...LABELS.shot.map((shot) => ({ change: { shot }, text: LABEL_TEXTS[shot] })),
];

const PLACES: readonly Choice[] = [
  { change: { place: undefined }, text: "Indoors and outdoors" },
  ...LABELS.place.map((place) => ({ change: { place }, text: LABEL_TEXTS[place] })),
];

const TIMES: readonly Choice[] = [
  { change: { time: undefined }, text: "Day and night" },
  ...LABELS.time.map((time) => ({ change: { time }, text: LABEL_TEXTS[time] })),
];

const ORDERS: readonly Choice[] = [
  { change: { order: undefined }, text: "By folder" },
  { change: { order: "best" }, text: "Best first" },
];

const EVERYWHERE: Choice = {
  change: { folder: undefined, sourceId: undefined },
  text: "All folders",
};

const hasMoments = ({ copies, photos, videos }: FolderSummary): boolean => photos + videos > copies;

/** The last part of a path, for people who added only a few folders. */
const nameOf = (path: string): string => path.split(/[/\\]/).findLast((part) => part) ?? path;

const listPlaces = (sources: readonly SourceSummary[]): Choice[] => [
  EVERYWHERE,
  ...sources.flatMap(({ folders, id, path }) => [
    { change: { folder: undefined, sourceId: id }, text: nameOf(path) },
    ...folders
      .filter((folder) => folder.folder !== "" && hasMoments(folder))
      .map(({ folder }) => ({
        change: { folder, sourceId: id },
        text: `${nameOf(path)}/${folder}`,
      })),
  ]),
];

/** Each choice adds one more person, who also has to be in the moment. */
const listPeople = (filter: MomentFilter, names: CommandOutput<"people.names">): Choice[] => {
  const chosen = filter.people ?? [];
  return names
    .filter(({ id }) => !chosen.includes(id))
    .map(({ id, name }) => ({ change: { people: [...chosen, id] }, key: id, text: name }));
};

const fits = (filter: MomentFilter, { change }: Choice): boolean =>
  Object.entries(change).every(([field, value]) => filter[field as keyof MomentFilter] === value);

const FilterField = ({ choices, filter, name }: FilterFieldProps) => {
  const navigate = useNavigate();
  const chosen = choices.findIndex((choice) => fits(filter, choice));
  return (
    <Select
      onValueChange={(index) => {
        void navigate({
          search: { ...filter, ...choices[Number(index)]?.change },
          to: SEARCH.path,
        });
      }}
      value={chosen === -1 ? "" : String(chosen)}
    >
      <SelectTrigger aria-label={name} className="max-w-72" size="sm">
        <SelectValue placeholder={name} />
      </SelectTrigger>
      <SelectContent>
        {choices.map(({ key, text }, index) => (
          <SelectItem key={key ?? text} value={String(index)}>
            <bdi>{text}</bdi>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};

interface DayFieldProps {
  field: "from" | "to";
  filter: MomentFilter;
  label: string;
}

/** Keeps its own text, so that the address does not get in the way while a date is typed. */
const DayField = ({ field, filter, label }: DayFieldProps) => {
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const day = filter[field];
  // The sidebar can clear the filter while the page stays.
  useEffect(() => {
    if (input.current && document.activeElement !== input.current) {
      input.current.value = day ?? "";
    }
  }, [day]);
  return (
    <label className="flex items-center gap-2 text-sm text-muted-foreground">
      {label}
      <Input
        className="h-8 w-auto"
        defaultValue={day ?? ""}
        onChange={({ target }) => {
          const typed = toMomentFilter({ [field]: target.value })[field];
          if (typed !== day) {
            void navigate({ search: { ...filter, [field]: typed }, to: SEARCH.path });
          }
        }}
        ref={input}
        type="date"
      />
    </label>
  );
};

interface FilterBarProps {
  filter: MomentFilter;
  names: CommandOutput<"people.names">;
  sources: readonly SourceSummary[];
  used: CommandOutput<"moments.used-filters">;
}

export const FilterBar = ({ filter, names, sources, used }: FilterBarProps) => (
  <div className="flex flex-wrap gap-2">
    <FilterField choices={listPlaces(sources)} filter={filter} name="Folder" />
    {names.length > 0 ? (
      <FilterField choices={listPeople(filter, names)} filter={filter} name="Person" />
    ) : null}
    <FilterField choices={KINDS} filter={filter} name="Kind" />
    <FilterField choices={QUALITIES} filter={filter} name="Quality" />
    {/* A filter that is on stays, so that it can be taken away. */}
    {used.hasFavorites || used.hasHidden || filter.onlyFavorites || filter.onlyHidden ? (
      <FilterField choices={MARKS} filter={filter} name="Marked" />
    ) : null}
    {used.groups.includes("mood") || filter.mood ? (
      <FilterField choices={MOODS} filter={filter} name={GROUP_TEXTS.mood} />
    ) : null}
    {used.groups.includes("shot") || filter.shot ? (
      <FilterField choices={SHOTS} filter={filter} name={GROUP_TEXTS.shot} />
    ) : null}
    <FilterField choices={PLACES} filter={filter} name={GROUP_TEXTS.place} />
    <FilterField choices={TIMES} filter={filter} name={GROUP_TEXTS.time} />
    <DayField field="from" filter={filter} label="From" />
    <DayField field="to" filter={filter} label="To" />
    {isSearch(filter) ? null : <FilterField choices={ORDERS} filter={filter} name="Order" />}
  </div>
);
