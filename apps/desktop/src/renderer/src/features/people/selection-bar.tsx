import { Button } from "@packages/ui/components/button";
import { JoinField } from "./join-field";
import type { Person } from "./person-card";
import type { PeopleChanges, PersonIds } from "./use-people-changes";

interface SelectionBarProps {
  changes: PeopleChanges;
  /** The chosen groups, the largest first. */
  chosen: readonly [Person, ...Person[]];
  onDone: () => void;
  others: readonly Person[];
}

/** What can be done with several groups at once. */
export const SelectionBar = ({ changes, chosen, onDone, others }: SelectionBarProps) => {
  const [first, ...rest] = chosen;
  const ids: PersonIds = [first.id, ...rest.map(({ id }) => id)];
  const areHidden = chosen.every(({ isHidden }) => isHidden);
  const finish = (isDone: boolean): void => {
    if (isDone) {
      onDone();
    }
  };
  return (
    <div className="sticky top-0 z-10 mb-3 flex flex-wrap items-center gap-2 rounded-lg bg-background p-2 shadow-panel">
      <span className="text-sm">{chosen.length} chosen</span>
      <Button
        disabled={chosen.length < 2}
        onClick={() => {
          void changes.join(ids, first.id).then(finish);
        }}
        size="sm"
      >
        Join into one
      </Button>
      <JoinField
        onJoin={(into) => {
          void changes.join(ids, into).then(finish);
        }}
        others={others}
      />
      <Button
        onClick={() => {
          void changes.hide(ids, !areHidden).then(finish);
        }}
        size="sm"
        variant="outline"
      >
        {areHidden ? "Show again" : "Hide"}
      </Button>
      <Button onClick={onDone} size="sm" variant="ghost">
        Cancel
      </Button>
    </div>
  );
};
