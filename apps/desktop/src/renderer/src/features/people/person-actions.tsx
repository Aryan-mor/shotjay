import { Link } from "@tanstack/react-router";
import { SEARCH } from "@/sections";
import { Button } from "@packages/ui/components/button";
import type { FaceId } from "./face-grid";
import { JoinField } from "./join-field";
import type { Person } from "./person-card";
import type { PeopleChanges } from "./use-people-changes";

interface PersonActionsProps {
  changes: PeopleChanges;
  chosen: ReadonlySet<FaceId>;
  onDone: () => void;
  /** Those this one can be joined with. */
  others: readonly Person[];
  person: Person;
}

export const PersonActions = ({ changes, chosen, onDone, others, person }: PersonActionsProps) => {
  const [first, ...rest] = [...chosen];
  // A group cannot lose all its faces. It is hidden instead.
  const isEveryFace = chosen.size >= person.faces;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {first ? (
        <>
          <Button
            disabled={isEveryFace}
            onClick={() => {
              const faceIds: [FaceId, ...FaceId[]] = [first, ...rest];
              void changes.change("Taken out", "people.remove-face", { faceIds }).then(onDone);
            }}
            size="sm"
            variant="outline"
          >
            Not this person
          </Button>
          <Button
            disabled={isEveryFace}
            onClick={() => {
              const faceIds: [FaceId, ...FaceId[]] = [first, ...rest];
              void changes.change("Moved to a new group", "people.split", { faceIds }).then(onDone);
            }}
            size="sm"
            variant="outline"
          >
            Split off
          </Button>
          <span className="text-sm text-muted-foreground">{chosen.size} chosen</span>
        </>
      ) : (
        <>
          <JoinField
            onJoin={(into) => {
              void changes.join([person.id], into);
            }}
            others={others}
          />
          <Button
            onClick={() => {
              void changes.hide([person.id], !person.isHidden);
            }}
            size="sm"
            variant="ghost"
          >
            {person.isHidden ? "Show this group" : "Hide this group"}
          </Button>
          <Button asChild size="sm" variant="ghost">
            <Link search={{ people: [person.id] }} to={SEARCH.path}>
              Show the moments
            </Link>
          </Button>
        </>
      )}
    </div>
  );
};
