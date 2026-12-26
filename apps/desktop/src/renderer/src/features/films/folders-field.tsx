import type { SourceSummary } from "@/features/library/source-summary";
import { Button } from "@packages/ui/components/button";
import { Checkbox } from "@packages/ui/components/checkbox";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@packages/ui/components/collapsible";
import { Label } from "@packages/ui/components/label";
import type { SaveFilm } from "./film-types";

interface FoldersFieldProps {
  chosen: readonly string[];
  save: SaveFilm;
  sources: readonly SourceSummary[];
}

export const FoldersField = ({ chosen, save, sources }: FoldersFieldProps) => {
  const all = new Set(sources.flatMap(({ folders }) => folders.map(({ folder }) => folder)));
  const shown = [...all].filter((folder) => folder !== "").toSorted();
  if (shown.length === 0) {
    return null;
  }
  return (
    <Collapsible className="space-y-2">
      <div className="flex items-center gap-3">
        <h2 className="text-sm font-medium">Footage</h2>
        <CollapsibleTrigger asChild>
          <Button size="sm" variant="outline">
            {chosen.length === 0
              ? "All folders"
              : `Only ${chosen.length} of ${shown.length} folders`}
          </Button>
        </CollapsibleTrigger>
      </div>
      <CollapsibleContent>
        <div className="grid max-h-56 grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-x-4 overflow-y-auto p-0.5">
          {shown.map((folder) => (
            <Label className="flex items-center gap-3 py-1 font-normal" key={folder}>
              <Checkbox
                checked={chosen.includes(folder)}
                onCheckedChange={(checked) => {
                  const others = chosen.filter((one) => one !== folder);
                  save({ folders: checked === true ? [...others, folder] : others });
                }}
              />
              <bdi className="break-all">{folder}</bdi>
            </Label>
          ))}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
};
