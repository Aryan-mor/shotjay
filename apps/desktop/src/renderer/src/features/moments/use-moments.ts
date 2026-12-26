import { useCallback, useEffect, useRef, useState } from "react";
import { loadCommand, showProblem } from "@/lib/commands";
import type { CommandOutput } from "@packages/core/commands";
import { MOMENTS_PER_READ } from "@packages/core/moments/moment-limits";
import type { MomentFilter } from "./moment-filter";

export type MomentDetails = CommandOutput<"moments.read">[number];
export type MomentId = MomentDetails["id"];

export type Reason = CommandOutput<"moments.similar">[number]["reasons"][number];

export type Said = NonNullable<CommandOutput<"moments.similar">[number]["said"]>;

interface Answer {
  ids: readonly MomentId[];
  /** Words that were taken for a mood. */
  moods: readonly string[];
  /** Names that were taken for people. */
  named: readonly string[];
  /** The sentences that were found, for the moments that were found by speech. */
  said: ReadonlyMap<MomentId, Said>;
  /** Why each moment was found. Empty when nothing was searched. */
  reasons: ReadonlyMap<MomentId, readonly Reason[]>;
}

export interface FoundMoments extends Answer {
  /** Another one for each answer. */
  key: number;
}

let answers = 0;

const toAnswer = (
  found: CommandOutput<"moments.similar">,
  moods: readonly string[] = [],
  named: readonly string[] = [],
): Answer => ({
  ids: found.map(({ id }) => id),
  moods,
  named,
  reasons: new Map(found.map(({ id, reasons }) => [id, reasons])),
  said: new Map(found.flatMap(({ id, said }) => (said ? [[id, said] as const] : []))),
});

const find = async (wanted: MomentFilter): Promise<Answer> => {
  const { like, order, picture, searchIn, text, withMoods, withNames, ...filter } = wanted;
  if (like) {
    return toAnswer(await loadCommand("moments.similar", { ...filter, id: like }));
  }
  if (picture) {
    return toAnswer(await loadCommand("moments.like-picture", { ...filter, file: picture }));
  }
  if (text) {
    const answer = await loadCommand("moments.search", {
      ...filter,
      searchIn,
      text,
      withMoods,
      withNames,
    });
    const named = answer.people.map(({ name }) => name);
    return toAnswer(answer.found, answer.moods, named);
  }
  const ids = await loadCommand("moments.find", { ...filter, order });
  return { ids, moods: [], named: [], reasons: new Map(), said: new Map() };
};

/**
 * The fitting moments. They only change when the filter does, when the search model arrives, or when
 * the user asks for it.
 */
export const useFoundMoments = (filter: MomentFilter, total: number, hasModel: boolean) => {
  const [found, setFound] = useState<FoundMoments>();
  const [round, setRound] = useState(0);
  const isEmpty = !found?.ids.length && total > 0;

  useEffect(() => {
    let isCurrent = true;
    find(filter)
      .then((answer) => {
        if (isCurrent) {
          answers += 1;
          setFound({ ...answer, key: answers });
        }
      })
      .catch(showProblem);
    return () => {
      isCurrent = false;
    };
  }, [filter, hasModel, isEmpty, round]);

  const reload = useCallback(() => {
    setRound((last) => last + 1);
  }, []);
  return { found, reload };
};

/** Gets the search ready while the user still types. */
export const usePreparedSearch = (hasModel: boolean): void => {
  useEffect(() => {
    if (hasModel) {
      loadCommand("moments.search-prepare", {}).catch(showProblem);
    }
  }, [hasModel]);
};

interface MomentDetailsList {
  details: ReadonlyMap<MomentId, MomentDetails>;
  /** Reads the known moments of a file again, after the user said something about it. */
  refresh: (fileId: MomentDetails["fileId"]) => void;
}

/** The details of the moments that are on the screen, and of those that were there before. */
export const useMomentDetails = (
  ids: readonly MomentId[],
  first: number,
  last: number,
): MomentDetailsList => {
  const [details, setDetails] = useState<ReadonlyMap<MomentId, MomentDetails>>(new Map());
  const asked = useRef(new Set<MomentId>());

  const read = useCallback((wanted: readonly MomentId[]): void => {
    for (let start = 0; start < wanted.length; start += MOMENTS_PER_READ) {
      const part = wanted.slice(start, start + MOMENTS_PER_READ);
      loadCommand("moments.read", { ids: part })
        .then((found) => {
          setDetails(
            (known) => new Map([...known, ...found.map((item) => [item.id, item] as const)]),
          );
        })
        .catch(showProblem);
    }
  }, []);

  useEffect(() => {
    const missing = ids.slice(first, last + 1).filter((id) => !asked.current.has(id));
    for (const id of missing) {
      asked.current.add(id);
    }
    read(missing);
  }, [first, ids, last, read]);

  const refresh = (fileId: MomentDetails["fileId"]): void => {
    read([...details.values()].filter((item) => item.fileId === fileId).map(({ id }) => id));
  };
  return { details, refresh };
};
