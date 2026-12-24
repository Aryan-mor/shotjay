import type { MomentDetails } from "@/features/moments/use-moments";
import { formatLength } from "@/lib/format";

interface BestRangeProps {
  moment: MomentDetails;
  /** Milliseconds from the start of the moment. */
  onSeek: (time: number) => void;
  position: number;
}

const percent = (part: number, whole: number): string => `${(part / whole) * 100}%`;

/** A line for the whole moment, with its best seconds. A press on them plays from there. */
export const BestRange = ({
  moment: { bestEnd, bestStart, end, start },
  onSeek,
  position,
}: BestRangeProps) => {
  const length = end - start;
  return (
    <div className="space-y-1.5" dir="ltr">
      <div className="relative h-4 rounded bg-muted shadow-key-pressed">
        {bestStart !== null && bestEnd !== null ? (
          <button
            aria-label={`Play the best seconds, ${formatLength(bestStart)} to ${formatLength(bestEnd)}`}
            className="absolute inset-y-0 rounded bg-primary outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            onClick={() => {
              onSeek(bestStart - start);
            }}
            style={{
              left: percent(bestStart - start, length),
              width: percent(bestEnd - bestStart, length),
            }}
            type="button"
          />
        ) : null}
        <span
          className="pointer-events-none absolute inset-y-0 w-0.5 bg-foreground"
          style={{ left: percent(Math.min(position, length), length) }}
        />
      </div>
      <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
        <span>{formatLength(start)}</span>
        <span>{bestStart === null ? "The best seconds are not measured yet" : "Best seconds"}</span>
        <span>{formatLength(end)}</span>
      </div>
    </div>
  );
};
