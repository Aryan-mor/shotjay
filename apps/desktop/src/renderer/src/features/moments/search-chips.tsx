import { useNavigate } from "@tanstack/react-router";
import { X } from "lucide-react";
import { SEARCH } from "@/sections";
import type { CommandOutput } from "@packages/core/commands";
import { Button } from "@packages/ui/components/button";
import type { MomentFilter } from "./moment-filter";

interface ChipProps {
  /** What happens to the search when the user takes it away. */
  change: MomentFilter;
  filter: MomentFilter;
  text: string;
}

const Chip = ({ change, filter, text }: ChipProps) => {
  const navigate = useNavigate();
  return (
    <Button
      aria-label={`${text}. Remove`}
      onClick={() => {
        void navigate({ search: { ...filter, ...change }, to: SEARCH.path });
      }}
      size="sm"
      variant="secondary"
    >
      {text}
      <X />
    </Button>
  );
};

const fileNameOf = (path: string): string => path.split(/[\\/]/).at(-1) ?? path;

const without = (people: MomentFilter["people"], person: string): MomentFilter["people"] => {
  const rest = people?.filter((other) => other !== person);
  return rest && rest.length > 0 ? rest : undefined;
};

interface SearchChipsProps {
  filter: MomentFilter;
  moods: readonly string[];
  /** Names that were found in the text. */
  named: readonly string[];
  /** Everyone who has a name. */
  names: CommandOutput<"people.names">;
}

/** What the search understood in a special way. The user can take each of them back. */
export const SearchChips = ({ filter, moods, named, names }: SearchChipsProps) => (
  <div className="mb-4 flex flex-wrap gap-2 empty:hidden">
    {filter.like ? (
      <Chip change={{ like: undefined }} filter={filter} text="Looks like the moment you chose" />
    ) : null}
    {filter.picture ? (
      <Chip
        change={{ picture: undefined }}
        filter={filter}
        text={`Looks like ${fileNameOf(filter.picture)}`}
      />
    ) : null}
    {filter.people?.map((person) => (
      <Chip
        change={{ people: without(filter.people, person) }}
        filter={filter}
        key={person}
        text={names.find(({ id }) => id === person)?.name ?? "A group without a name"}
      />
    ))}
    {named.length > 0 ? (
      <Chip change={{ withNames: false }} filter={filter} text={`Person: ${named.join(", ")}`} />
    ) : null}
    {moods.length > 0 ? (
      <Chip change={{ withMoods: false }} filter={filter} text={`Mood: ${moods.join(", ")}`} />
    ) : null}
  </div>
);
