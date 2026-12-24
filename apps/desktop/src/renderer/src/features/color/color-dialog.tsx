import { useState } from "react";
import type { FolderSummary } from "@/features/library/source-summary";
import { useAction } from "@/lib/commands";
import { formatCount } from "@/lib/format";
import { COLOR_PROFILES, type ColorProfile } from "@packages/db/files/color-profile";
import { Button } from "@packages/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@packages/ui/components/dialog";
import { Skeleton } from "@packages/ui/components/skeleton";
import { PROFILE_LABELS } from "./profile-labels";
import { useSamples } from "./use-samples";

interface ColorDialogProps {
  folder: FolderSummary;
  onClose: () => void;
}

interface SampleButtonProps {
  isChosen: boolean;
  onChoose: () => void;
  picture: string | undefined;
  profile: ColorProfile;
}

const SampleButton = ({ isChosen, onChoose, picture, profile }: SampleButtonProps) => (
  <button
    aria-pressed={isChosen}
    className="rounded-lg border bg-card p-1.5 text-sm shadow-key outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 active:translate-y-px active:shadow-key-pressed aria-pressed:border-primary aria-pressed:text-primary"
    onClick={onChoose}
    type="button"
  >
    {picture === undefined ? (
      <Skeleton className="aspect-video w-full" />
    ) : (
      <img
        alt=""
        className="aspect-video w-full rounded-md bg-black object-contain"
        src={picture}
      />
    )}
    <span className="block pt-1.5 pb-0.5 font-medium">{PROFILE_LABELS[profile]}</span>
  </button>
);

export const ColorDialog = ({ folder, onClose }: ColorDialogProps) => {
  const [clip, setClip] = useState(0);
  const run = useAction();
  const place = { folder: folder.folder, sourceId: folder.sourceId };
  const { isLoading, problem, samples } = useSamples({ ...place, clip });

  const choose = async (profile: ColorProfile): Promise<void> => {
    if (await run("folders.setColor", { ...place, profile })) {
      onClose();
    }
  };

  return (
    <Dialog onOpenChange={onClose} open>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Which picture looks right?</DialogTitle>
          <DialogDescription>
            The camera did not say how it wrote its colors. Your choice counts for{" "}
            {formatCount(folder.clipsWithoutMark, "clip")} in{" "}
            <bdi>{folder.folder || "the main folder"}</bdi>. Your files are not changed.
          </DialogDescription>
        </DialogHeader>
        {problem ? (
          <p className="text-sm text-destructive" role="alert">
            {problem}
          </p>
        ) : null}
        <div aria-busy={isLoading} className="grid grid-cols-3 gap-3">
          {COLOR_PROFILES.map((profile) => (
            <SampleButton
              isChosen={folder.chosenProfile === profile}
              key={profile}
              onChoose={() => {
                void choose(profile);
              }}
              picture={samples?.samples[profile]}
              profile={profile}
            />
          ))}
        </div>
        <DialogFooter className="items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            <bdi>{samples?.name}</bdi>
          </p>
          <Button
            disabled={isLoading || (samples?.clips ?? 0) < 2}
            onClick={() => {
              setClip(clip + 1);
            }}
            variant="outline"
          >
            Show another clip
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
