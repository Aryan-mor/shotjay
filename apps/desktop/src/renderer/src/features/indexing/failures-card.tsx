import { useAction } from "@/lib/commands";
import { formatNumber, formatPlace } from "@/lib/format";
import type { CommandOutput } from "@packages/core/commands";
import { Button } from "@packages/ui/components/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@packages/ui/components/card";

type Failure = CommandOutput<"indexing.failures">[number];

interface FailuresCardProps {
  failures: readonly Failure[];
  /** There can be more than the list shows. */
  total: number;
}

export const FailuresCard = ({ failures, total }: FailuresCardProps) => {
  const run = useAction();
  return (
    <Card>
      <CardHeader>
        <CardTitle>Files that could not be read</CardTitle>
        <CardDescription>
          {total > failures.length
            ? `The first ${formatNumber(failures.length)} of ${formatNumber(total)}.`
            : "Everything else goes on without them."}
        </CardDescription>
        <CardAction>
          <Button
            onClick={() => {
              void run("indexing.retry", {});
            }}
            variant="outline"
          >
            Try all again
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        <ul className="divide-y">
          {failures.map((failure) => (
            <li
              className="flex items-center gap-4 py-2 text-sm"
              key={`${failure.fileId} ${failure.step}`}
            >
              <div className="min-w-0 flex-1">
                <p className="truncate" title={failure.root}>
                  <bdi>{formatPlace(failure)}</bdi>
                </p>
                <p className="text-muted-foreground">{failure.error}</p>
              </div>
              <Button
                onClick={() => {
                  void run("indexing.retry", { fileId: failure.fileId });
                }}
                size="sm"
                variant="ghost"
              >
                Try again
              </Button>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
};
