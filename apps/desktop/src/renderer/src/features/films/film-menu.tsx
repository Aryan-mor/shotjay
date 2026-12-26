import { useNavigate } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import { useAction } from "@/lib/commands";
import { FILMS } from "@/sections";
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
import type { Film } from "./film-types";

export const FilmMenu = ({ film: { id, name } }: { film: Film }) => {
  const run = useAction();
  const navigate = useNavigate();
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button className="ms-auto" size="sm" variant="ghost">
          <Trash2 />
          Delete film
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this film?</AlertDialogTitle>
          <AlertDialogDescription>
            <bdi>{name}</bdi>
            <br />
            Its plans and its draft are deleted. Your footage, the songs and finished videos stay.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              void navigate({ search: {}, to: FILMS.path }).then(() => run("films.delete", { id }));
            }}
          >
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
