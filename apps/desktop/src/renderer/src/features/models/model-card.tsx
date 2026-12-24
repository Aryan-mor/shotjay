import { ProgressBar } from "@/components/progress-bar";
import { useAction } from "@/lib/commands";
import { formatSize } from "@/lib/format";
import type { CommandOutput } from "@packages/core/commands";
import type { ModelId } from "@packages/core/models/models";
import { Button } from "@packages/ui/components/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@packages/ui/components/card";

export type ModelState = CommandOutput<"model.state">;

/** What the card says about one model. The size comes from its state. */
export interface ModelText {
  id: ModelId;
  title: string;
  /** Why it is needed, before the size and the source of the download. */
  reason: string;
  /** Where the download comes from. */
  source: string;
  /** What is true once it is here, and until then. */
  after: string;
}

const ModelProgress = ({ percent, problem, status }: ModelState) => (
  <CardContent className="space-y-3">
    {status === "downloading" ? <ProgressBar name="Download" percent={percent} /> : null}
    {problem ? (
      <p className="text-sm text-destructive" role="alert">
        {problem}
      </p>
    ) : null}
  </CardContent>
);

/** Asks before the download of a model. Nothing when it is there. */
export const ModelCard = ({ model, text }: { model: ModelState; text: ModelText }) => {
  const run = useAction();
  const { problem, remaining, status } = model;
  if (status === "ready") {
    return null;
  }
  const isLoading = status === "downloading";
  const next = status === "broken" ? "Try again" : "Download";
  return (
    <Card>
      <CardHeader>
        <CardTitle>{text.title}</CardTitle>
        <CardDescription className="max-w-[65ch] text-pretty">
          {text.reason}: {formatSize(remaining)} to download from {text.source}. {text.after}
        </CardDescription>
        <CardAction>
          <Button
            onClick={() => {
              void run(isLoading ? "model.cancel" : "model.download", { model: text.id });
            }}
            variant={isLoading ? "outline" : "default"}
          >
            {isLoading ? "Stop" : next}
          </Button>
        </CardAction>
      </CardHeader>
      {isLoading || problem ? <ModelProgress {...model} /> : null}
    </Card>
  );
};
