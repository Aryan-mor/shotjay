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

export const FaceData = () => {
  const [isOpen, setIsOpen] = useState(false);
  const run = useAction();

  const remove = async (): Promise<void> => {
    if (await run("people.delete-all", {})) {
      setIsOpen(false);
    }
  };

  return (
    <section className="space-y-2">
      <h2 className="text-sm font-medium">Faces</h2>
      <p className="max-w-[65ch] text-sm text-muted-foreground">
        Faces, their small pictures and the names of people are kept in the folder of this library.
      </p>
      <AlertDialog onOpenChange={setIsOpen} open={isOpen}>
        <AlertDialogTrigger asChild>
          <Button variant="outline">Delete all face data</Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete all face data?</AlertDialogTitle>
            <AlertDialogDescription>
              All faces, their pictures, the groups and the names you gave are deleted. Your videos
              and photos stay as they are. Shotjay stops looking for faces until you turn it on
              again on the People page.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                // Stays open until everything is really gone.
                event.preventDefault();
                void remove();
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
};
