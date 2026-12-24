import { useAction } from "@/lib/commands";
import { Badge } from "@packages/ui/components/badge";
import { Button } from "@packages/ui/components/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@packages/ui/components/card";
import { FolderTable } from "./folder-table";
import { RemoveSource } from "./remove-source";
import { describeSource, type SourceSummary } from "./source-summary";

interface SourceCardProps {
  source: SourceSummary;
}

export const SourceCard = ({ source }: SourceCardProps) => {
  const run = useAction();
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2 leading-normal">
          <bdi className="break-all">{source.path}</bdi>
          {source.isOffline ? <Badge variant="outline">Not connected</Badge> : null}
        </CardTitle>
        <CardDescription>
          {source.isScanning ? "Looking for videos and photos…" : describeSource(source)}
        </CardDescription>
        <CardAction className="flex gap-1">
          <Button
            disabled={source.isScanning}
            onClick={() => {
              void run("sources.scan", { id: source.id });
            }}
            size="sm"
            variant="ghost"
          >
            Look for changes
          </Button>
          <RemoveSource source={source} />
        </CardAction>
      </CardHeader>
      {source.folders.length > 0 ? (
        <CardContent>
          <FolderTable folders={source.folders} />
        </CardContent>
      ) : null}
    </Card>
  );
};
