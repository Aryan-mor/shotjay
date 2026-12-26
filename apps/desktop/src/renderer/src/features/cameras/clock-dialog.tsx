import { useState } from "react";
import { useAction } from "@/lib/commands";
import { formatDate, formatPlace, toDateTimeInput } from "@/lib/format";
import { Button } from "@packages/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@packages/ui/components/dialog";
import { Input } from "@packages/ui/components/input";
import { Label } from "@packages/ui/components/label";
import { Skeleton } from "@packages/ui/components/skeleton";
import { thumbnailUrl } from "../../../../shared/media-url";
import { describeCamera, describeDays, type Camera } from "./camera";
import { useSample } from "./use-sample";

/** "Another picture" jumps this far, because neighbors often look the same. */
const STEPS = 10;

interface ClockDialogProps {
  camera: Camera;
  onClose: () => void;
}

export const ClockDialog = ({ camera, onClose }: ClockDialogProps) => {
  const [index, setIndex] = useState(0);
  /** What the user typed. Undefined until then. */
  const [typed, setTyped] = useState<string>();
  const run = useAction();
  const place = { camera: camera.camera, sourceId: camera.sourceId };
  const sample = useSample({ ...place, index });

  const saved = camera.difference ?? 0;
  const before = sample ? new Date(sample.shownAt.getTime() + saved) : undefined;
  const shown = before ? toDateTimeInput(before) : "";
  const real = typed ?? shown;
  // Both as the field has them, without parts of a second, so that these stay as they were.
  const difference = saved + new Date(real).getTime() - new Date(shown).getTime();
  const isValid = Number.isFinite(difference);

  const moved = (date: Date | null): Date | null =>
    date && new Date(date.getTime() - saved + (isValid ? difference : saved));

  const save = async (next: null | number): Promise<void> => {
    if (await run("cameras.setClock", { ...place, difference: next })) {
      onClose();
    }
  };

  return (
    <Dialog onOpenChange={onClose} open>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>When was this really taken?</DialogTitle>
          <DialogDescription>
            The same correction counts for all files of <bdi>{describeCamera(camera)}</bdi> in this
            folder. Your files are not changed.
          </DialogDescription>
        </DialogHeader>
        {sample?.picture ? (
          <img
            alt=""
            className="aspect-video w-full rounded-md bg-black object-contain"
            src={thumbnailUrl(sample.fileId, sample.picture.pictureSet, sample.picture.at)}
          />
        ) : null}
        {sample ? null : <Skeleton className="aspect-video w-full" />}
        {sample ? (
          <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
            <p className="break-all">
              <bdi>{formatPlace(sample)}</bdi>, the camera says {formatDate(sample.shownAt)}
              {sample.picture ? null : ". There is no picture until this folder was looked through"}
            </p>
            <Button
              disabled={sample.count < 2}
              onClick={() => {
                setTyped(undefined);
                setIndex(index + Math.ceil(sample.count / STEPS));
              }}
              size="sm"
              variant="outline"
            >
              Another picture
            </Button>
          </div>
        ) : null}
        <div className="space-y-2">
          <Label htmlFor="taken-at">Really taken</Label>
          <Input
            id="taken-at"
            onChange={(event) => {
              setTyped(event.target.value);
            }}
            step={1}
            type="datetime-local"
            value={real}
          />
        </div>
        <p aria-live="polite" className="text-sm">
          The files of this camera: {describeDays(moved(camera.first), moved(camera.last))}
        </p>
        <DialogFooter className="sm:justify-between">
          <Button
            disabled={camera.difference === null}
            onClick={() => {
              void save(null);
            }}
            variant="ghost"
          >
            Remove the correction
          </Button>
          <Button
            disabled={!sample || !isValid || difference === saved}
            onClick={() => {
              void save(difference === 0 ? null : difference);
            }}
          >
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
