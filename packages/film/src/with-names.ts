/** Short names of people, as in {P1}, become their real names only here, on this computer. */
export const withNames = (
  words: string,
  names: Readonly<Partial<Record<string, string>>>,
): string => words.replaceAll(/\{(P\d+)\}/g, (all, person: string) => names[person] ?? all);
