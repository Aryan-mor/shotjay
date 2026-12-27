import { useState } from "react";
import { FACE_MODEL_TEXT } from "@/features/models/face-model-text";
import { ModelCard, type ModelState } from "@/features/models/model-card";
import { PageHeader } from "@/layout/page-header";
import { useAction } from "@/lib/commands";
import { PEOPLE } from "@/sections";
import type { CommandOutput } from "@packages/core/commands";
import { Button } from "@packages/ui/components/button";
import { PersonCard, type Person } from "./person-card";
import { PersonDialog } from "./person-dialog";
import { SamePersonCard } from "./same-person-card";
import { SelectionBar } from "./selection-bar";
import { UndoNote } from "./undo-note";
import { usePeopleChanges } from "./use-people-changes";
import { useSteadyOrder } from "./use-steady-order";

/** Smaller groups are behind "Show more", unless they have a name. */
const LEAST_FACES = 5;

interface PeoplePageProps {
  list: CommandOutput<"people.list">;
  model: ModelState;
}

const TurnedOff = () => {
  const run = useAction();
  return (
    <div className="space-y-4">
      <p className="text-muted-foreground">
        You deleted all face data, so Shotjay does not look for faces.
      </p>
      <Button
        onClick={() => {
          void run("people.turn-on", {});
        }}
      >
        Look for faces again
      </Button>
    </div>
  );
};

const isShown = ({ faces, isHidden, name }: Person): boolean =>
  !isHidden && (name !== "" || faces >= LEAST_FACES);

export const PeoplePage = ({ list: { areOff, grouped, people }, model }: PeoplePageProps) => {
  const [showsAll, setShowsAll] = useState(false);
  const changes = usePeopleChanges();
  const [chosenIds, setChosenIds] = useState<ReadonlySet<Person["id"]>>(new Set());
  const shown = showsAll ? people : people.filter(isShown);
  const named = shown.filter(({ name }) => name !== "");
  const unnamed = useSteadyOrder(shown.filter(({ name }) => name === ""));
  const open = people.find(({ id }) => id === changes.openId);
  const [first, ...rest] = people.filter(({ id, name }) => chosenIds.has(id) && name === "");
  const toggle = (id: Person["id"]): void => {
    setChosenIds((last) => last.symmetricDifference(new Set([id])));
  };
  // Only groups without a name can be chosen together, so the others make room.
  const cards = first ? unnamed : [...named, ...unnamed];
  const hasMore = people.length > shown.length || showsAll;
  return (
    <>
      <PageHeader summary={PEOPLE.summary} title={PEOPLE.title} />
      <div className="mb-4 max-w-4xl empty:hidden">
        {areOff ? <TurnedOff /> : <ModelCard model={model} text={FACE_MODEL_TEXT} />}
      </div>
      {!areOff && people.length === 0 && model.status === "ready" ? (
        <p className="text-muted-foreground">
          No faces yet. They appear while Shotjay looks through your footage.
        </p>
      ) : null}
      {first || areOff ? null : (
        <SamePersonCard changes={changes} grouped={grouped} people={people} />
      )}
      {first ? (
        <SelectionBar
          changes={changes}
          chosen={[first, ...rest]}
          onDone={() => {
            setChosenIds(new Set());
          }}
          others={people.filter(({ id, isHidden }) => !chosenIds.has(id) && !isHidden)}
        />
      ) : null}
      {open ? null : (
        <div className="mb-3 empty:hidden">
          <UndoNote changes={changes} />
        </div>
      )}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-3">
        {cards.map((person) => (
          <PersonCard
            isChosen={chosenIds.has(person.id)}
            key={person.id}
            onOpen={() => {
              // While groups are being chosen, a press chooses one more.
              if (first && person.name === "") {
                toggle(person.id);
              } else {
                changes.open(person.id);
              }
            }}
            onToggle={
              person.name === ""
                ? () => {
                    toggle(person.id);
                  }
                : undefined
            }
            person={person}
          />
        ))}
      </div>
      {hasMore ? (
        <Button
          className="mt-4"
          onClick={() => {
            setShowsAll(!showsAll);
          }}
          variant="outline"
        >
          {showsAll ? "Show fewer" : "Show more"}
        </Button>
      ) : null}
      {open ? (
        <PersonDialog
          changes={changes}
          grouped={grouped}
          others={people.filter(({ id, isHidden }) => id !== open.id && !isHidden)}
          person={open}
        />
      ) : null}
    </>
  );
};
