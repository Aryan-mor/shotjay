import { useEffect, useState } from "react";
import { toast } from "sonner";
import { loadCommand } from "@/lib/commands";
import { Button } from "@packages/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@packages/ui/components/dialog";
import { FaceGrid, FACES_AT_ONCE, type Face, type FaceId } from "./face-grid";
import { NameField } from "./name-field";
import { PersonActions } from "./person-actions";
import type { Person } from "./person-card";
import { SamePersonCard } from "./same-person-card";
import { UndoNote } from "./undo-note";
import type { PeopleChanges } from "./use-people-changes";

interface PersonDialogProps {
  changes: PeopleChanges;
  /** Rises each time the grouping of faces is over. */
  grouped: number;
  others: readonly Person[];
  person: Person;
}

const useFaces = ({ faces, id }: Person): readonly Face[] => {
  const [found, setFound] = useState<readonly Face[]>([]);
  useEffect(() => {
    loadCommand("people.read", { id })
      .then((answer) => {
        setFound(answer.faces);
      })
      .catch((error: unknown) => {
        toast.error(error instanceof Error ? error.message : String(error));
      });
  }, [faces, id]);
  return found;
};

const PersonFaces = ({ changes, others, person }: Omit<PersonDialogProps, "grouped">) => {
  const faces = useFaces(person);
  const [chosen, setChosen] = useState<ReadonlySet<FaceId>>(new Set());
  const [limit, setLimit] = useState(FACES_AT_ONCE);
  const toggle = (id: FaceId): void => {
    setChosen((last) => last.symmetricDifference(new Set([id])));
  };
  return (
    <>
      <NameField key={person.name} onRename={changes.rename} person={person} />
      <PersonActions
        changes={changes}
        chosen={chosen}
        onDone={() => {
          setChosen(new Set());
        }}
        others={others}
        person={person}
      />
      <FaceGrid chosen={chosen} faces={faces.slice(0, limit)} onToggle={toggle} />
      {faces.length > limit ? (
        <Button
          onClick={() => {
            setLimit(limit + FACES_AT_ONCE);
          }}
          variant="outline"
        >
          Show more faces
        </Button>
      ) : null}
    </>
  );
};

export const PersonDialog = ({ changes, grouped, others, person }: PersonDialogProps) => (
  <Dialog
    onOpenChange={(isOpen) => {
      if (!isOpen) {
        changes.open(undefined);
      }
    }}
    open
  >
    <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-3xl">
      <DialogHeader>
        <DialogTitle>
          <bdi>{person.name || "Who is this?"}</bdi>
        </DialogTitle>
        <DialogDescription>
          Choose faces that are someone else, to take them out of this group.
        </DialogDescription>
      </DialogHeader>
      <UndoNote changes={changes} />
      {person.name ? (
        <SamePersonCard
          about={person.id}
          changes={changes}
          grouped={grouped}
          // Not the bare id: `PersonFaces` beside it has that key.
          key={`guesses:${person.id}`}
          people={[person, ...others]}
        />
      ) : null}
      <PersonFaces changes={changes} key={person.id} others={others} person={person} />
    </DialogContent>
  </Dialog>
);
