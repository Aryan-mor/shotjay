import { wordsOf } from "./uniform-text";

interface MoodAbout {
  /** English, because the model knows moods best in this language. */
  phrases: readonly string[];
  /** What people type for it. */
  words: readonly string[];
}

/** "Funny" is not here: the model could not tell it from any other group of people. */
const MOODS = {
  calm: {
    phrases: ["a calm quiet scene", "a peaceful landscape", "stillness and silence"],
    words: ["calm", "peaceful", "quiet", "serene", "آرام", "آرامش", "ساکت"],
  },
  energetic: {
    phrases: ["wild energetic dancing", "a party crowd jumping", "people running with energy"],
    words: ["energetic", "lively", "پرانرژی", "پر انرژی", "پرشور", "پر شور", "پرهیجان", "پر هیجان"],
  },
  joyful: {
    phrases: ["people laughing with joy", "happy smiling faces", "a joyful celebration"],
    words: [
      ...["cheerful", "happy", "happiness", "joy", "joyful"],
      ...["خوشحال", "خوشحالی", "شاد", "شادی"],
      // The model does not know these in Persian. In English it does.
      ...["خنده", "خندان", "خندیدن", "می خندد", "می خندند"],
    ],
  },
  romantic: {
    phrases: [
      "a romantic couple kissing",
      "two lovers looking into each other's eyes",
      "a romantic moment of a couple",
    ],
    words: ["romantic", "رمانتیک", "رومانتیک", "عاشقانه"],
  },
  sad: {
    phrases: ["a person crying with tears", "a sad lonely person", "grief and sorrow"],
    words: ["sad", "sadness", "sorrowful", "اندوهگین", "غم", "غمگین", "ناراحت"],
  },
  solemn: {
    phrases: ["a serious formal ceremony", "people standing solemnly", "a dignified solemn moment"],
    words: ["ceremonial", "solemn", "باوقار", "با وقار"],
  },
  tender: {
    phrases: ["a tender hug", "a gentle loving touch", "a parent embracing a child with love"],
    words: ["affectionate", "tender", "پرمحبت", "پر محبت", "بامحبت", "با محبت", "لطیف"],
  },
} as const satisfies Record<string, MoodAbout>;

export type Mood = keyof typeof MOODS;

export const ALL_MOODS = Object.keys(MOODS) as Mood[];

export const phrasesOf = (mood: Mood): readonly string[] => MOODS[mood].phrases;

const MOOD_OF_WORD = new Map(
  Object.entries(MOODS).flatMap(([mood, { words }]) =>
    words.map((word) => [wordsOf(word).join(" "), mood as Mood] as const),
  ),
);

const LONGEST = 2;

/** The mood that a text begins with, and how many words name it. */
export const moodAtStart = (
  words: readonly string[],
): undefined | { length: number; mood: Mood } => {
  for (let length = LONGEST; length > 0; length -= 1) {
    const mood = MOOD_OF_WORD.get(words.slice(0, length).join(" "));
    if (mood) {
      return { length, mood };
    }
  }
  return undefined;
};
