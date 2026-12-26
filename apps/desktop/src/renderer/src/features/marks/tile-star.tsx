import { Star } from "lucide-react";
import type { MarkedMomentProps } from "./marked-moment";
import { useMark } from "./use-mark";

/** Always there for a favorite, and otherwise while the tile is used. */
export const TileStar = ({ moment: { fileId, id, isFavorite }, onChange }: MarkedMomentProps) => {
  const mark = useMark(fileId, onChange);
  return (
    <button
      aria-label="Favorite"
      aria-pressed={isFavorite}
      className="absolute inset-e-1.5 top-1.5 rounded bg-black/70 p-1 text-white opacity-0 outline-none group-hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-pressed:opacity-100"
      onClick={() => {
        void mark("moments.set-favorite", { id, isFavorite: !isFavorite });
      }}
      type="button"
    >
      <Star className={isFavorite ? "size-4 fill-current" : "size-4"} />
    </button>
  );
};
