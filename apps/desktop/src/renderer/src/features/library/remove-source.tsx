import { useState } from "react";
import { useAction } from "@/lib/commands";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@packages/ui/components/alert-dialog";
import { Button } from "@packages/ui/components/button";
import type { SourceSummary } from "./source-summary";

interface RemoveSourceProps {
  source: SourceSummary;
}

export const RemoveSource = ({ source: { id, path } }: RemoveSourceProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const run = useAction();

  const remove = async (): Promise<void> => {
    if (await run("sources.remove", { id })) {
      setIsOpen(false);
    }
  };

  return (
    <AlertDialog onOpenChange={setIsOpen} open={isOpen}>
      <AlertDialogTrigger asChild>
        <Button size="sm" variant="ghost">
          Remove
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove this folder from the library?</AlertDialogTitle>
          <AlertDialogDescription>
            <bdi className="break-all">{path}</bdi>
            <br />
            Your files stay where they are. What Shotjay found out about them is deleted, together
            with the colors, favorites, hidden moments and labels you chose, and its items in your
            reels.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={(event) => {
              // Stays open until the folder is really gone.
              event.preventDefault();
              void remove();
            }}
          >
            Remove
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
