import { listNamedPeople } from "@packages/db/faces/query";
import type { CoreContext } from "../define-command";
import type { FilmParts } from "./film-parts";

const asPattern = (name: string): RegExp =>
  new RegExp(
    `(?<![\\p{L}\\p{N}])${name.replaceAll(/[$()*+.?[\\\]^{|}]/g, String.raw`\$&`)}(?![\\p{L}\\p{N}])`,
    "giu",
  );

/** Puts the short names of the film in place of the names the library knows, before a model reads it. */
export const hideNames = (
  { db }: Pick<CoreContext, "db">,
  { people }: Pick<FilmParts, "people">,
  text: string,
): string => {
  const shorts = new Map(people.map(({ short, value }) => [value, short]));
  return listNamedPeople(db)
    .toSorted((one, other) => other.name.length - one.name.length)
    .reduce(
      (hidden, { id, name }) =>
        hidden.replaceAll(asPattern(name), () => shorts.get(id) ?? "somebody"),
      text,
    );
};
