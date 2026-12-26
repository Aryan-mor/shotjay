import { Star } from "lucide-react";
import { Button } from "@packages/ui/components/button";
import type { MarkedMomentProps } from "./marked-moment";
import { useMark } from "./use-mark";

export const FavoriteButton = ({
  moment: { fileId, id, isFavorite },
  onChange,
}: MarkedMomentProps) => {
  const mark = useMark(fileId, onChange);
  return (
    <Button
      aria-pressed={isFavorite}
      onClick={() => {
        void mark("moments.set-favorite", { id, isFavorite: !isFavorite });
      }}
      size="sm"
      variant="outline"
    >
      <Star className={isFavorite ? "fill-current" : undefined} />
      Favorite
    </Button>
  );
};
