import type { CommandInput } from "@packages/core/commands";
import { SEARCH_IN, type SearchIn } from "@packages/core/search/search-in";
import { LABELS } from "@packages/db/moments/labels";

/** Which moments the address asks for. */
export type MomentFilter = CommandInput<"moments.find"> &
  Partial<Pick<CommandInput<"moments.search">, "searchIn" | "text" | "withMoods" | "withNames">> & {
    /** The id of a moment. Finds others that look like it. */
    like?: string | undefined;
    /** The path of a picture of the user. Finds moments that look like it. */
    picture?: string | undefined;
  };

const textOf = (value: unknown): string | undefined =>
  typeof value === "string" && value !== "" ? value : undefined;

const oneOf = <Value extends string>(value: unknown, values: readonly Value[]): undefined | Value =>
  values.find((known) => known === value);

/** As 2024-05-01. A date field gives years such as 0002 while the user still types one. */
const dayOf = (value: unknown): string | undefined =>
  typeof value === "string" && /^(19|2\d)\d{2}-\d{2}-\d{2}$/.test(value) ? value : undefined;

/** Undefined means everywhere, so that the address stays short. */
const placesOf = (value: unknown): [SearchIn, ...SearchIn[]] | undefined => {
  const places = SEARCH_IN.filter((place) => Array.isArray(value) && value.includes(place));
  const [first, ...others] = places;
  return first && places.length < SEARCH_IN.length ? [first, ...others] : undefined;
};

const textsOf = (value: unknown): string[] | undefined => {
  const texts = Array.isArray(value) ? value.flatMap((item) => textOf(item) ?? []) : [];
  return texts.length > 0 ? texts : undefined;
};

/** The core checks these values again. Here they only need the right type. */
export const toMomentFilter = ({
  folder,
  from,
  kind,
  like,
  minQuality,
  mood,
  onlyFavorites,
  onlyHidden,
  order,
  people,
  picture,
  place,
  searchIn,
  shot,
  sourceId,
  text,
  time,
  to,
  withMoods,
  withNames,
}: Record<string, unknown>): MomentFilter => ({
  folder: textOf(folder),
  from: dayOf(from),
  kind: oneOf(kind, ["photo", "video"]),
  like: textOf(like),
  minQuality: typeof minQuality === "number" ? minQuality : undefined,
  mood: oneOf(mood, LABELS.mood),
  onlyFavorites: onlyFavorites === true ? true : undefined,
  onlyHidden: onlyHidden === true ? true : undefined,
  order: oneOf(order, ["best"]),
  people: textsOf(people),
  picture: textOf(picture),
  place: oneOf(place, LABELS.place),
  searchIn: placesOf(searchIn),
  shot: oneOf(shot, LABELS.shot),
  sourceId: textOf(sourceId),
  // An address that only has digits in it gives a number.
  text: typeof text === "number" ? String(text) : textOf(text),
  time: oneOf(time, LABELS.time),
  to: dayOf(to),
  withMoods: withMoods === false ? false : undefined,
  withNames: withNames === false ? false : undefined,
});

/** The answer has an order of its own: what fits best comes first. */
export const isSearch = ({ like, picture, text }: MomentFilter): boolean =>
  like !== undefined || picture !== undefined || text !== undefined;
