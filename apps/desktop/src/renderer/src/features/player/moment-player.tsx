import { useNavigate } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, Images } from "lucide-react";
import type { KeyboardEvent } from "react";
import type { MomentDetails, Reason } from "@/features/moments/use-moments";
import { AddToReel } from "@/features/reels/add-to-reel";
import { SEARCH } from "@/sections";
import { Button } from "@packages/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@packages/ui/components/dialog";
import { MomentFacts } from "./moment-facts";
import { MomentView } from "./moment-view";

interface MomentPlayerProps {
  /** Undefined when nothing is open. */
  moment: MomentDetails | undefined;
  onClose: () => void;
  /** Undefined at the end of the list. */
  onNext: (() => void) | undefined;
  /** Undefined at the start of the list. */
  onPrevious: (() => void) | undefined;
  reasons: readonly Reason[] | undefined;
  /** The start of the sentence that was found. */
  saidAt: number | undefined;
}

const SimilarButton = ({ id }: Pick<MomentDetails, "id">) => {
  const navigate = useNavigate();
  return (
    <Button
      onClick={() => {
        void navigate({ search: { like: id }, to: SEARCH.path });
      }}
      size="sm"
      variant="outline"
    >
      <Images />
      Find similar
    </Button>
  );
};

export const MomentPlayer = ({
  moment,
  onClose,
  onNext,
  onPrevious,
  reasons,
  saidAt,
}: MomentPlayerProps) => {
  const onKeyDown = (event: KeyboardEvent): void => {
    const step = { ArrowLeft: onPrevious, ArrowRight: onNext }[event.key];
    // In a text field the arrows move inside the text.
    const isTyping = (event.target as HTMLElement).closest("input, select") !== null;
    if (step && !isTyping) {
      event.preventDefault();
      step();
    }
  };
  return (
    <Dialog
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          onClose();
        }
      }}
      open={moment !== undefined}
    >
      {moment ? (
        <DialogContent className="outline-none sm:max-w-4xl" onKeyDownCapture={onKeyDown}>
          <DialogHeader>
            <DialogTitle className="pe-8">
              <bdi className="break-all">{moment.name}</bdi>
            </DialogTitle>
            <DialogDescription className="sr-only">
              Plays the moment. The left and right arrow keys go to the one before and after.
            </DialogDescription>
          </DialogHeader>
          {/* The start is in the key, because two items of a reel can share one moment. */}
          <MomentView key={`${moment.id}-${saidAt}`} moment={moment} startAt={saidAt} />
          <MomentFacts moment={moment} reasons={reasons} />
          <div className="flex justify-between" dir="ltr">
            <Button disabled={!onPrevious} onClick={onPrevious} size="sm" variant="outline">
              <ChevronLeft />
              Previous
            </Button>
            <div className="flex gap-2">
              <AddToReel momentId={moment.id} />
              {moment.isSearchable ? <SimilarButton id={moment.id} /> : null}
            </div>
            <Button disabled={!onNext} onClick={onNext} size="sm" variant="outline">
              Next
              <ChevronRight />
            </Button>
          </div>
        </DialogContent>
      ) : null}
    </Dialog>
  );
};
