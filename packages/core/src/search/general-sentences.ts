import type { Language } from "./read-query";

/**
 * Sentences about nothing special. Some pictures fit every sentence of a language, so the search
 * subtracts how well a picture fits these.
 */
export const GENERAL_SENTENCES: Record<Exclude<Language, "other">, readonly string[]> = {
  en: [
    ...["a photo", "a red bicycle", "a cat on a sofa", "a busy street in the city"],
    ...["a plate of fruit", "a child playing football", "a computer on a desk"],
    ...["an airplane in the sky", "a snowy mountain", "a dog running on the beach"],
    ...["a book on a shelf", "a train station", "a sad film", "a happy day", "an empty room"],
    "a doctor in a hospital",
  ],
  fa: [
    ...["یک عکس", "دوچرخه ی قرمز", "گربه روی مبل", "خیابان شلوغ شهر", "بشقاب میوه"],
    ...["بچه ای که فوتبال بازی می کند", "کامپیوتر روی میز", "هواپیما در آسمان", "کوه برفی"],
    ...["سگی که در ساحل می دود", "کتاب در قفسه", "ایستگاه قطار", "فیلم غمگین", "روز شاد"],
    ...["اتاق خالی", "پزشک در بیمارستان"],
  ],
};
