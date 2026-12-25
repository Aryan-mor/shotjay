import { useNavigate } from "@tanstack/react-router";
import type { FolderSummary, SourceSummary } from "@/features/library/source-summary";
import { SEARCH } from "@/sections";
import type { CommandOutput } from "@packages/core/commands";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@packages/ui/components/select";
import { isSearch, type MomentFilter } from "./moment-filter";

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

const PLACES: readonly Choice[] = [
  { change: { place: undefined }, text: "Indoors and outdoors" },
  { change: { place: "indoor" }, text: "Indoors" },
  { change: { place: "outdoor" }, text: "Outdoors" },
];

const TIMES: readonly Choice[] = [
  { change: { time: undefined }, text: "Day and night" },
  { change: { time: "day" }, text: "By day" },
  { change: { time: "night" }, text: "At night" },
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

interface FilterBarProps {
  filter: MomentFilter;
  names: CommandOutput<"people.names">;
  sources: readonly SourceSummary[];
}

export const FilterBar = ({ filter, names, sources }: FilterBarProps) => (
  <div className="flex flex-wrap gap-2">
    <FilterField choices={listPlaces(sources)} filter={filter} name="Folder" />
    {names.length > 0 ? (
      <FilterField choices={listPeople(filter, names)} filter={filter} name="Person" />
    ) : null}
    <FilterField choices={KINDS} filter={filter} name="Kind" />
    <FilterField choices={QUALITIES} filter={filter} name="Quality" />
    <FilterField choices={PLACES} filter={filter} name="Place" />
    <FilterField choices={TIMES} filter={filter} name="Time" />
    {isSearch(filter) ? null : <FilterField choices={ORDERS} filter={filter} name="Order" />}
  </div>
);
