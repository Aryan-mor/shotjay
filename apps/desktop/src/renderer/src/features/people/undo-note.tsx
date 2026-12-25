import { Button } from "@packages/ui/components/button";
import type { PeopleChanges } from "./use-people-changes";

/** Says what was just done, with a button that takes it back. */
export const UndoNote = ({ changes: { undo, undoable } }: { changes: PeopleChanges }) =>
  undoable ? (
    <div className="flex items-center gap-3 text-sm" role="status">
      {undoable.done}
      <Button
        onClick={() => {
          void undo();
        }}
        size="sm"
        variant="outline"
      >
        Undo
      </Button>
    </div>
  ) : null;
