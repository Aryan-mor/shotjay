import { EyeOff, ImageIcon } from "lucide-react";
import { useState, type PointerEvent } from "react";
import { TileStar } from "@/features/marks/tile-star";
import { formatLength } from "@/lib/format";
import { thumbnailUrl } from "../../../../shared/media-url";
import { describeReasons } from "./reasons";
import type { MomentDetails, Reason } from "./use-moments";

interface MomentTileProps {
  /** Undefined while it is loading. */
  moment: MomentDetails | undefined;
  /** The user said something about the moment. */
  onChange: (fileId: MomentDetails["fileId"]) => void;
  onOpen: () => void;
  /** Why it was found. Undefined when nothing was searched. */
  reasons: readonly Reason[] | undefined;
  /** The sentence that was found. */
  said: string | undefined;
}

const describe = ({ end, isHidden, kind, name, start }: MomentDetails): string => {
  const place = kind === "photo" ? name : `${name}, ${formatLength(start)} to ${formatLength(end)}`;
  return isHidden ? `${place}, hidden` : place;
};

/** Moving over a tile shows the start, the middle and the end of the moment. */
export const MomentTile = ({ moment, onChange, onOpen, reasons = [], said }: MomentTileProps) => {
  const [place, setPlace] = useState(0.5);
  if (!moment) {
    return <div className="aspect-video animate-pulse rounded-lg bg-muted" />;
  }
  const { end, fileId, isHidden, kind, name, pictures, pictureSet, start } = moment;
  const picture = pictures[Math.min(Math.floor(place * pictures.length), pictures.length - 1)];

  const follow = ({ clientX, currentTarget }: PointerEvent): void => {
    const { left, width } = currentTarget.getBoundingClientRect();
    setPlace(Math.max((clientX - left) / width, 0));
  };

  return (
    <div className="group relative">
      <button
        aria-label={describe(moment)}
        className="block w-full rounded-lg text-start outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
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
          {isHidden ? (
            <span className="absolute inset-s-1.5 bottom-1.5 rounded bg-black/70 px-1.5 py-0.5 text-white">
              <EyeOff className="size-3.5" />
            </span>
          ) : null}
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
      <TileStar moment={moment} onChange={onChange} />
    </div>
  );
};
