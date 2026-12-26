import { Checkbox } from "@packages/ui/components/checkbox";
import { Label } from "@packages/ui/components/label";
import type { Film, PersonName, SaveFilm } from "./film-types";

interface PeopleFieldProps {
  chosen: Film["people"];
  names: readonly PersonName[];
  save: SaveFilm;
}

/** The order of the choice counts: the first one is the main person. */
export const PeopleField = ({ chosen, names, save }: PeopleFieldProps) => {
  const ids = chosen.map(({ id }) => id);
  return (
    <section className="space-y-2">
      <h2 className="text-sm font-medium">People</h2>
      {names.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Give people a name on the People page, and you can make films about them.
        </p>
      ) : (
        <div className="flex flex-wrap gap-x-5 gap-y-1">
          {names.map(({ id, name }) => (
            <Label className="flex items-center gap-2 py-1 font-normal" key={id}>
              <Checkbox
                checked={ids.includes(id)}
                onCheckedChange={(checked) => {
                  const others = ids.filter((one) => one !== id);
                  save({ people: checked === true ? [...others, id] : others });
                }}
              />
              <bdi>{name}</bdi>
            </Label>
          ))}
        </div>
      )}
    </section>
  );
};
