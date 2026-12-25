import { useState } from "react";
import { useAction, type RunAction } from "@/lib/commands";
import type { Person } from "./person-card";

/** At least one. */
export type PersonIds = [Person["id"], ...Person["id"][]];

interface Undoable {
  /** The group to open again when the change is taken back. */
  back: Person["id"] | undefined;
  done: string;
}

/**
 * The open group, and the last change that was made. It can be taken back until a group is opened or
 * closed. The core keeps only one change, so a new one replaces it.
 */
export const usePeopleChanges = () => {
  const run = useAction();
  const [openId, setOpenId] = useState<Person["id"]>();
  const [undoable, setUndoable] = useState<Undoable>();

  const open = (id: Person["id"] | undefined): void => {
    setOpenId(id);
    setUndoable(undefined);
  };
  const change = async (done: string, ...call: Parameters<RunAction>): Promise<boolean> => {
    const isDone = await run(...call);
    if (isDone) {
      setUndoable({ back: openId, done });
    }
    return isDone;
  };
  const join = async (from: PersonIds, into: Person["id"]): Promise<boolean> => {
    const before = openId;
    // Opened first, because the open group is gone once it is joined.
    if (before) {
      setOpenId(into);
    }
    const isDone = await run("people.join", { from, into });
    if (isDone) {
      setUndoable({ back: before, done: "Joined" });
    } else {
      setOpenId(before);
    }
    return isDone;
  };
  const hide = (ids: PersonIds, isHidden: boolean): Promise<boolean> =>
    change(isHidden ? "Hidden" : "Shown again", "people.hide", { ids, isHidden });
  const rename = async (id: Person["id"], name: string): Promise<void> => {
    setUndoable(undefined);
    await run("people.rename", { id, name });
  };
  const undo = async (): Promise<void> => {
    if (undoable && (await run("people.undo", {}))) {
      open(undoable.back);
    }
  };

  return { change, hide, join, open, openId, rename, undo, undoable };
};

export type PeopleChanges = ReturnType<typeof usePeopleChanges>;
