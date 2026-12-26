import { ProgressBar } from "@/components/progress-bar";
import { useAction } from "@/lib/commands";
import { formatDuration, formatNumber } from "@/lib/format";
import { Button } from "@packages/ui/components/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@packages/ui/components/card";
import { describeStatus, type IndexingStatus } from "./progress";

type StepCounts = IndexingStatus["steps"]["identify"];

const STEPS = [
  { name: "Read what each file is", step: "identify" },
  { name: "Find the moments and make thumbnails", step: "split" },
  { name: "Learn what each picture shows", step: "embed" },
  { name: "Measure the quality and find the best seconds", step: "measure" },
  { name: "Find and group faces", step: "faces" },
  { name: "Listen to what is said", step: "speech" },
] as const;

const describeCounts = ({ done, failed, unreachable, waiting }: StepCounts): string =>
  [
    `${formatNumber(done)} done`,
    waiting > 0 && `${formatNumber(waiting)} waiting`,
    failed > 0 && `${formatNumber(failed)} failed`,
    unreachable > 0 && `${formatNumber(unreachable)} cannot be reached now`,
  ]
    .filter((part) => part !== false)
    .join(" · ");

interface StatusCardProps {
  hasFaceModel: boolean;
  hasModel: boolean;
  hasSpeechModel: boolean;
  status: IndexingStatus;
}

const describeRest = ({
  hasFaceModel,
  hasModel,
  hasSpeechModel,
  status,
}: StatusCardProps): string => {
  const { steps, timeLeft, waiting } = status;
  if (waiting > 0) {
    return `About ${formatDuration(timeLeft)} left. You can go on working, or close the app and continue later.`;
  }
  if (!hasModel && steps.embed.waiting > 0) {
    return "The rest starts when the search model is here.";
  }
  if (!hasFaceModel && steps.faces.waiting > 0) {
    return "Faces are searched when the face models are here.";
  }
  return !hasSpeechModel && steps.speech.waiting > 0
    ? "Listening starts when the speech model is here."
    : "Nothing is waiting.";
};

const StepList = ({ steps }: Pick<IndexingStatus, "steps">) => (
  <dl className="space-y-2 text-sm">
    {STEPS.map(({ name, step }) => (
      <div className="flex flex-wrap justify-between gap-x-6" key={step}>
        <dt>{name}</dt>
        <dd className="text-muted-foreground tabular-nums">{describeCounts(steps[step])}</dd>
      </div>
    ))}
  </dl>
);

export const StatusCard = (props: StatusCardProps) => {
  const { status } = props;
  const run = useAction();
  const isStopped = status.isPaused || status.problem !== "";
  return (
    <Card>
      <CardHeader>
        <CardTitle>{describeStatus(status)}</CardTitle>
        <CardDescription>{describeRest(props)}</CardDescription>
        <CardAction>
          <Button
            onClick={() => {
              void run(isStopped ? "indexing.continue" : "indexing.pause", {});
            }}
            variant={isStopped ? "default" : "outline"}
          >
            {isStopped ? "Continue" : "Pause"}
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-4">
        <ProgressBar name="Progress" percent={status.percent} />
        <StepList steps={status.steps} />
        {status.problem ? (
          <p className="text-sm text-destructive" role="alert">
            {status.problem}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
};
