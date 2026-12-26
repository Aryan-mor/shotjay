import { ProgressBar } from "@/components/progress-bar";
import { useAction } from "@/lib/commands";
import { Button } from "@packages/ui/components/button";
import type { Film } from "./film-types";

export const FilmProgress = ({ film: { id, progress, step } }: { film: Film }) => {
  const run = useAction();
  return (
    <div className="flex items-end gap-4 rounded-lg bg-card p-4 shadow-panel">
      <div className="flex-1 space-y-2">
        <p className="text-sm" role="status">
          {step || "Starting"}…
        </p>
        <ProgressBar name={step || "Starting"} percent={Math.round(progress * 100)} />
      </div>
      <Button
        onClick={() => {
          void run("films.stop", { id });
        }}
        size="sm"
        variant="outline"
      >
        Stop
      </Button>
    </div>
  );
};
