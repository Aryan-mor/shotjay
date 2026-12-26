import { useEffect, useState } from "react";
import { toast } from "sonner";
import { loadCommand } from "@/lib/commands";
import { guessKey, keepOrder, type Guess } from "./guess-queue";

/** Undefined when it failed, so that the questions that are there stay. */
const readGuesses = async (): Promise<Guess[] | undefined> => {
  try {
    return await loadCommand("people.suggestions", {});
  } catch (error) {
    toast.error(error instanceof Error ? error.message : String(error));
    return undefined;
  }
};

/**
 * The open questions, undefined until the first answer. Asked again after each change of the user
 * and each time the grouping of faces is over, but not while they are only being searched.
 */
export const useGuesses = (change: unknown, grouped: number) => {
  const [guesses, setGuesses] = useState<readonly Guess[]>();
  const [answered, setAnswered] = useState<ReadonlySet<string>>(new Set());
  const [order, setOrder] = useState<readonly string[]>([]);
  const added = guesses?.map(guessKey).filter((key) => !order.includes(key)) ?? [];
  if (added.length > 0) {
    setOrder([...order, ...added]);
  }

  // An empty list after a failed first try ends the skeleton.
  const show = (next: Guess[] | undefined): void => {
    setGuesses((last) => next ?? last ?? []);
  };

  useEffect(() => {
    let isOld = false;
    void readGuesses().then((next) => {
      if (!isOld) {
        show(next);
      }
    });
    return () => {
      isOld = true;
    };
  }, [change, grouped]);

  /** Takes the questions away at once, and back again if they are still open after saving. */
  const answer = async (keys: readonly string[], save: () => Promise<unknown>): Promise<void> => {
    setAnswered((last) => last.union(new Set(keys)));
    await save();
    show(await readGuesses());
    setAnswered((last) => last.difference(new Set(keys)));
  };

  const open =
    guesses && keepOrder(order, guesses).filter((guess) => !answered.has(guessKey(guess)));
  return { answer, open };
};
