import { useNavigate } from "@tanstack/react-router";
import { SEARCH } from "@/sections";
import { SEARCH_IN, type SearchIn } from "@packages/core/search/search-in";
import { Checkbox } from "@packages/ui/components/checkbox";
import { Label } from "@packages/ui/components/label";
import type { MomentFilter } from "./moment-filter";

const TEXTS: Record<SearchIn, string> = {
  name: "File names",
  picture: "What is shown",
  speech: "What is said",
};

/** Where a typed text is looked for. At least one place stays chosen. */
export const SearchInField = ({ filter }: { filter: MomentFilter }) => {
  const navigate = useNavigate();
  const chosen = filter.searchIn ?? SEARCH_IN;
  const choose = (place: SearchIn, isWanted: boolean): void => {
    const next = SEARCH_IN.filter((other) => (other === place ? isWanted : chosen.includes(other)));
    const [first, ...others] = next;
    if (!first) {
      return;
    }
    void navigate({
      replace: true,
      search: {
        ...filter,
        searchIn: next.length === SEARCH_IN.length ? undefined : [first, ...others],
      },
      to: SEARCH.path,
    });
  };
  return (
    <fieldset className="mb-4 flex flex-wrap items-center gap-4 text-sm">
      <legend className="sr-only">Search in</legend>
      <span aria-hidden className="text-muted-foreground">
        Search in
      </span>
      {SEARCH_IN.map((place) => (
        <Label key={place}>
          <Checkbox
            checked={chosen.includes(place)}
            disabled={chosen.length === 1 && chosen.includes(place)}
            onCheckedChange={(state) => {
              choose(place, state === true);
            }}
          />
          {TEXTS[place]}
        </Label>
      ))}
    </fieldset>
  );
};
