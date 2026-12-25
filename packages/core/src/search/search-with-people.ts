import type { Database } from "@packages/db/database";
import { findMoments } from "@packages/db/moments/query";
import type { takeNames } from "./person-names";
import type { Found } from "./rank";
import { MOST_RESULTS, type Search } from "./search";

interface Parts {
  db: Database;
  search: Search;
}

const withReason = (found: readonly Found[]): Found[] =>
  found.map((one) => ({ ...one, reasons: [...one.reasons, "person"] }));

/** A search in which the typed names count as people, and the other words as usual. */
export const searchWithPeople = async (
  { db, search }: Parts,
  { people, rest }: ReturnType<typeof takeNames>,
  wanted: Parameters<Search["byText"]>[0],
) => {
  if (people.length === 0) {
    return { ...(await search.byText(wanted)), people };
  }
  const filter = {
    ...wanted.filter,
    people: [...(wanted.filter.people ?? []), ...people.map(({ id }) => id)],
  };
  // Only names were typed, so every moment with these people fits, the best first.
  if (rest === "") {
    const found = findMoments(db, { ...filter, order: "best" })
      .slice(0, MOST_RESULTS)
      .map((id): Found => ({ id, reasons: [] }));
    return { found: withReason(found), moods: [], people };
  }
  const answer = await search.byText({ ...wanted, filter, text: rest });
  return { ...answer, found: withReason(answer.found), people };
};
