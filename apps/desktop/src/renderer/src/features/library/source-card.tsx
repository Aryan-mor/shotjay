import type { Camera } from "@/features/cameras/camera";
import { CameraTable } from "@/features/cameras/camera-table";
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
  cameras: readonly Camera[];
  source: SourceSummary;
}

export const SourceCard = ({ cameras, source }: SourceCardProps) => {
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
        <CardContent className="space-y-6">
          <FolderTable folders={source.folders} />
          {cameras.length > 0 ? <CameraTable cameras={cameras} /> : null}
        </CardContent>
      ) : null}
    </Card>
  );
};
