import { useAction } from "@/lib/commands";
import { formatLength, formatPlace } from "@/lib/format";
import type { CommandOutput } from "@packages/core/commands";
import { LABELS, type LabelValue } from "@packages/db/moments/labels";
import { Button } from "@packages/ui/components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@packages/ui/components/card";
import { GROUP_TEXTS, LABEL_TEXTS } from "./label-texts";

export type LostMark = CommandOutput<"marks.lost">[number];

const describe = ({ group, value }: LostMark): string => {
  if (group === "favorite") {
    return "Favorite";
  }
  if (group === "hidden") {
    return "Hidden";
  }
  const labels: readonly LabelValue[] = LABELS[group];
  const label = labels.find((known) => known === value);
  return `${GROUP_TEXTS[group]}: ${label ? LABEL_TEXTS[label] : "None"}`;
};

/** What the user said about seconds that a file lost. It counts again when they come back. */
export const LostMarksCard = ({ marks }: { marks: readonly LostMark[] }) => {
  const run = useAction();
  return (
    <Card>
      <CardHeader>
        <CardTitle>What you said about parts that are gone</CardTitle>
        <CardDescription>
          These files are shorter than before. Shotjay keeps what you said, in case the longer file
          comes back.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="divide-y">
          {marks.map((mark) => (
            <li className="flex items-center gap-4 py-2 text-sm" key={mark.id}>
              <div className="min-w-0 flex-1">
                <p className="truncate" title={mark.root}>
                  <bdi>{formatPlace(mark)}</bdi>
                </p>
                <p className="text-muted-foreground">
                  {describe(mark)}, {formatLength(mark.start)} to {formatLength(mark.end)}
                </p>
              </div>
              <Button
                onClick={() => {
                  void run("marks.delete", { id: mark.id });
                }}
                size="sm"
                variant="ghost"
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
};
