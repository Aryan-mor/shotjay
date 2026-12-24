import { ImageIcon } from "lucide-react";
import { useState, type PointerEvent } from "react";
import { formatLength } from "@/lib/format";
import { thumbnailUrl } from "../../../../shared/media-url";
import { describeReasons } from "./reasons";
import type { MomentDetails, Reason } from "./use-moments";

interface MomentTileProps {
  /** Undefined while it is loading. */
  moment: MomentDetails | undefined;
  onOpen: () => void;
  /** Why it was found. Undefined when nothing was searched. */
  reasons: readonly Reason[] | undefined;
  /** The sentence that was found. */
  said: string | undefined;
}

const describe = ({ end, kind, name, start }: MomentDetails): string =>
  kind === "photo" ? name : `${name}, ${formatLength(start)} to ${formatLength(end)}`;

/** Moving over a tile shows the start, the middle and the end of the moment. */
export const MomentTile = ({ moment, onOpen, reasons = [], said }: MomentTileProps) => {
  const [place, setPlace] = useState(0.5);
  if (!moment) {
    return <div className="aspect-video animate-pulse rounded-lg bg-muted" />;
  }
  const { end, fileId, kind, name, pictures, pictureSet, start } = moment;
  const picture = pictures[Math.min(Math.floor(place * pictures.length), pictures.length - 1)];

  const follow = ({ clientX, currentTarget }: PointerEvent): void => {
    const { left, width } = currentTarget.getBoundingClientRect();
    setPlace(Math.max((clientX - left) / width, 0));
  };

  return (
    <button
      aria-label={describe(moment)}
      className="group block w-full rounded-lg text-start outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      onClick={onOpen}
      onPointerLeave={() => {
        setPlace(0.5);
      }}
      onPointerMove={follow}
      type="button"
    >
      <div className="relative aspect-video overflow-hidden rounded-lg bg-muted">
        {picture === undefined ? null : (
          <img
            alt=""
            className="size-full object-contain"
            decoding="async"
            draggable={false}
            src={thumbnailUrl(fileId, pictureSet, picture)}
          />
        )}
        {/* Nearly every result is found by its picture, so only the other reasons stand out. */}
        <span className="absolute inset-s-1.5 top-1.5 rounded bg-black/70 px-1.5 py-0.5 text-xs text-white empty:hidden">
          {describeReasons(reasons.filter((reason) => reason !== "picture"))}
        </span>
        <span
          className="absolute inset-e-1.5 bottom-1.5 rounded bg-black/70 px-1.5 py-0.5 text-xs text-white tabular-nums"
          dir="ltr"
        >
          {kind === "photo" ? <ImageIcon className="size-3.5" /> : formatLength(end - start)}
        </span>
      </div>
      <p className="mt-1.5 truncate text-xs text-muted-foreground group-hover:text-foreground">
        <bdi>{said ?? name}</bdi>
      </p>
    </button>
  );
};
