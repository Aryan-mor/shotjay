import { ArrowDown, ArrowUp, Play, X } from "lucide-react";
import { useState } from "react";
import { useAction } from "@/lib/commands";
import { formatLength, formatPlace } from "@/lib/format";
import type { CommandOutput } from "@packages/core/commands";
import { Button } from "@packages/ui/components/button";
import { Input } from "@packages/ui/components/input";
import { thumbnailUrl } from "../../../../shared/media-url";

export type ReelItem = CommandOutput<"reels.read">["items"][number];

const SECOND = 1000;
const STEP = 0.1;

const toSeconds = (milliseconds: number): string => String(milliseconds / SECOND);
const toMilliseconds = (seconds: string): number => Math.round(Number(seconds) * SECOND);

const RangeForm = ({ item: { best, duration, end, id, start } }: { item: ReelItem }) => {
  const [from, setFrom] = useState(toSeconds(start));
  const [to, setTo] = useState(toSeconds(end));
  const run = useAction();
  const save = (range: { end: number; start: number }): void => {
    void run("reels.set-range", { ...range, itemId: id });
  };
  const isChanged = toMilliseconds(from) !== start || toMilliseconds(to) !== end;
  const field = (label: string, value: string, onChange: (value: string) => void) => (
    <label className="flex items-center gap-1.5 text-sm text-muted-foreground">
      {label}
      <Input
        className="h-8 w-24 tabular-nums"
        dir="ltr"
        max={duration === null ? undefined : duration / SECOND}
        min={0}
        onChange={({ target }) => {
          onChange(target.value);
        }}
        step={STEP}
        type="number"
        value={value}
      />
    </label>
  );
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      // The core says what is wrong, in words.
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        save({ end: toMilliseconds(to), start: toMilliseconds(from) });
      }}
    >
      {field("From", from, setFrom)}
      {field("to", to, setTo)}
      <span className="text-sm text-muted-foreground">seconds</span>
      {isChanged ? (
        <Button size="sm" type="submit">
          Save
        </Button>
      ) : null}
      {best && (best.start !== start || best.end !== end) ? (
        <Button
          onClick={() => {
            save(best);
          }}
          size="sm"
          type="button"
          variant="ghost"
        >
          Use best seconds
        </Button>
      ) : null}
    </form>
  );
};

interface ReelItemRowProps {
  item: ReelItem;
  /** Undefined at the end of the list. */
  onDown: (() => void) | undefined;
  onPlay: () => void;
  onRemove: () => void;
  /** Undefined at the start of the list. */
  onUp: (() => void) | undefined;
  order: number;
}

export const ReelItemRow = ({ item, onDown, onPlay, onRemove, onUp, order }: ReelItemRowProps) => {
  const { end, fileId, isMissing, kind, momentId, picture, start } = item;
  return (
    <li className="flex gap-3 rounded-lg bg-card p-3 shadow-panel">
      <span className="w-6 pt-1 text-end text-sm text-muted-foreground tabular-nums">{order}</span>
      <button
        aria-label={`Play ${item.name}`}
        className="relative aspect-video w-40 shrink-0 self-start overflow-hidden rounded-md bg-black outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        disabled={momentId === null}
        onClick={onPlay}
        type="button"
      >
        {picture ? (
          <img
            alt=""
            className="size-full object-contain"
            src={thumbnailUrl(fileId, picture.set, picture.at)}
          />
        ) : null}
        <Play className="absolute inset-0 m-auto size-6 text-white drop-shadow" />
      </button>
      <div className="min-w-0 flex-1 space-y-2">
        <p className="truncate text-sm font-medium">
          <bdi>{formatPlace(item)}</bdi>
        </p>
        {kind === "video" ? (
          <>
            <RangeForm item={item} key={`${start}-${end}`} />
            <p className="text-xs text-muted-foreground">Length {formatLength(end - start)}</p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Photo</p>
        )}
        {isMissing ? (
          <p className="text-sm text-destructive">The file cannot be reached now.</p>
        ) : null}
      </div>
      <div className="flex items-start gap-1">
        <Button aria-label="Move up" disabled={!onUp} onClick={onUp} size="icon" variant="ghost">
          <ArrowUp />
        </Button>
        <Button
          aria-label="Move down"
          disabled={!onDown}
          onClick={onDown}
          size="icon"
          variant="ghost"
        >
          <ArrowDown />
        </Button>
        <Button aria-label="Remove from the reel" onClick={onRemove} size="icon" variant="ghost">
          <X />
        </Button>
      </div>
    </li>
  );
};
