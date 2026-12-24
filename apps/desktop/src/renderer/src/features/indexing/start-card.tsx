import { countClipsWithoutColor, type SourceSummary } from "@/features/library/source-summary";
import { useAction } from "@/lib/commands";
import { formatCount, formatDuration, formatSize } from "@/lib/format";
import { Button } from "@packages/ui/components/button";
import {
  Card,
  CardAction,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@packages/ui/components/card";

/** Asks before the long part of the work, with what it takes. Nothing for a folder that has started. */
export const StartCard = ({ source }: { source: SourceSummary }) => {
  const run = useAction();
  const { estimate, id, isScanning, path } = source;
  const withoutColor = countClipsWithoutColor(source);
  if (!estimate || isScanning || estimate.time === 0) {
    return null;
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle className="leading-normal">
          Find the moments in <bdi className="break-all">{path}</bdi>
        </CardTitle>
        <CardDescription className="max-w-[65ch] text-pretty">
          Shotjay looks through every video and photo once, in about {formatDuration(estimate.time)}
          . It needs about {formatSize(estimate.space)} for thumbnails in the library folder. You
          can pause at any time.
        </CardDescription>
        {withoutColor > 0 ? (
          <CardDescription className="max-w-[65ch] text-pretty">
            The color of {formatCount(withoutColor, "video")} is still unknown. It is quicker to
            choose it in the library first.
          </CardDescription>
        ) : null}
        <CardAction>
          <Button
            onClick={() => {
              void run("sources.start", { id });
            }}
          >
            Start
          </Button>
        </CardAction>
      </CardHeader>
    </Card>
  );
};
