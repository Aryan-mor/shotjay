import { Activity, useState } from "react";
import { formatCount } from "@/lib/format";
import { Button } from "@packages/ui/components/button";
import { Skeleton } from "@packages/ui/components/skeleton";
import { guessKey } from "./guess-queue";
import type { Person } from "./person-card";
import { SamePersonSide } from "./same-person-side";
import { useGuesses } from "./use-guesses";
import type { PeopleChanges } from "./use-people-changes";

/** How many questions after the shown one are made ready, out of sight. */
const AHEAD = 3;

interface SamePersonCardProps {
  /** Only the questions about this named person. */
  about?: Person["id"];
  changes: PeopleChanges;
  /** Rises each time the grouping of faces is over. */
  grouped: number;
  people: readonly Person[];
}

export const SamePersonCard = ({ about, changes, grouped, people }: SamePersonCardProps) => {
  const { answer, open: guesses } = useGuesses(changes.undoable, grouped);
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set());

  if (!guesses) {
    // A question needs two groups.
    return people.length > 1 ? <Skeleton className="mb-4 h-70 w-full" /> : null;
  }
  const byId = new Map(people.map((person) => [person.id, person]));
  const open = guesses.flatMap((guess) => {
    const [first, second] = [byId.get(guess.one), byId.get(guess.into)];
    const key = guessKey(guess);
    const isAsked = !about || guess.into === about;
    return first && second && isAsked && !skipped.has(key) ? [{ first, key, second }] : [];
  });
  const [next] = open;
  if (!next) {
    return null;
  }
  const { first, key, second } = next;
  // A joined group is gone, so no other question about it may show up.
  const withFirst = guesses
    .filter(({ into, one }) => into === first.id || one === first.id)
    .map(guessKey);
  return (
    <section className="mb-4 flex flex-col gap-3 rounded-lg p-3 shadow-panel">
      <h2 className="text-sm font-medium">
        Is this the same person?{" "}
        <span className="text-muted-foreground">({formatCount(open.length, "question")})</span>
      </h2>
      {open.slice(0, 1 + AHEAD).map((question, index) => (
        <Activity key={question.key} mode={index === 0 ? "visible" : "hidden"}>
          <div className="flex flex-wrap items-start gap-6">
            <SamePersonSide key={`${question.first.id}:${grouped}`} person={question.first} />
            <SamePersonSide key={`${question.second.id}:${grouped}`} person={question.second} />
          </div>
        </Activity>
      ))}
      <div className="flex flex-wrap gap-2">
        <Button
          onClick={() => {
            void answer(withFirst, () => changes.join([first.id], second.id));
          }}
          size="sm"
        >
          Same person
        </Button>
        <Button
          onClick={() => {
            void answer([key], () =>
              changes.change("Marked as different", "people.apart", {
                into: second.id,
                one: first.id,
              }),
            );
          }}
          size="sm"
          variant="outline"
        >
          Different
        </Button>
        <Button
          onClick={() => {
            setSkipped(new Set([...skipped, key]));
          }}
          size="sm"
          variant="ghost"
        >
          Not sure
        </Button>
      </div>
    </section>
  );
};
