import { isUnspaced } from "@packages/db/speech/languages";
import type { Language, Sentence, Word } from "@packages/db/speech/speech-schema";
import { groupParts, PADDING, type Group } from "./groups";
import { toSentences } from "./sentences";
import { SAMPLE_RATE, type ReadSound, type Span } from "./sound";

/** Below this, the detected language is not to be trusted. */
const SURE = 0.3;

export interface Guess {
  /** Empty when no speech was heard. */
  language: string;
  probability: number;
}

/** The models, behind an interface, so that they can be replaced. */
export interface SpeechEngine {
  detect: (sound: Float32Array, languages: readonly Language[]) => Guess;
  /** The words of this sound, with their times from its start. */
  recognize: (sound: Float32Array, language: Language) => Word[];
  /** Where someone speaks. */
  findSpeech: (read: ReadSound, samples: number) => Promise<Span[]>;
}

/** More languages than this are not all tried, which would take long and mislead. */
const MOST_TRIED = 3;

/** The languages to recognize a sound in, after detection said what it heard. */
const toTry = (guess: Guess, languages: readonly Language[]): readonly Language[] => {
  const heard = languages.find((language) => language === guess.language);
  if (heard && guess.probability >= SURE) {
    return [heard];
  }
  // The try with the most words wins, which only works between languages that count alike.
  if (languages.length <= MOST_TRIED && !languages.some(isUnspaced)) {
    return languages;
  }
  return heard ? [heard] : languages.slice(0, MOST_TRIED);
};

const toSample = (seconds: number): number => Math.round(seconds * SAMPLE_RATE);

const join = (sounds: readonly Float32Array[]): Float32Array => {
  const joined = new Float32Array(sounds.reduce((sum, { length }) => sum + length, 0));
  let place = 0;
  for (const sound of sounds) {
    joined.set(sound, place);
    place += sound.length;
  }
  return joined;
};

const shift = (words: readonly Word[], by: number): Word[] =>
  words.map(({ end, start, text }) => ({ end: end + by, start: start + by, text }));

/** Tries several languages when detection is not sure. A wrong one gives few words or none. */
const recognizeGroup = async (
  engine: SpeechEngine,
  read: ReadSound,
  { parts, span }: Group,
  languages: readonly Language[],
): Promise<Sentence[]> => {
  const speech = await Promise.all(
    parts.map(({ end, start }) => read(toSample(start), toSample(end))),
  );
  const guess = engine.detect(join(speech), languages);
  const tried = toTry(guess, languages);
  const sound = await read(toSample(span.start), toSample(span.end));
  const [first] = tried
    .map((language) => ({ language, words: engine.recognize(sound, language) }))
    .sort((a, b) => b.words.length - a.words.length);
  if (!first) {
    return [];
  }
  return toSentences(shift(first.words, span.start), first.language);
};

/** Everything that is said in a sound, sentence by sentence. */
export const transcribe = async (
  engine: SpeechEngine,
  read: ReadSound,
  samples: number,
  languages: readonly Language[],
): Promise<Sentence[]> => {
  const groups = groupParts(await engine.findSpeech(read, samples));
  const sentences: Sentence[] = [];
  for (const group of groups) {
    sentences.push(...(await recognizeGroup(engine, read, group, languages)));
  }
  return sentences;
};

/** Recognizes one stretch again, in a language that the user chose. */
export const transcribeSpan = async (
  engine: SpeechEngine,
  read: ReadSound,
  { end, start }: Span,
  language: Language,
): Promise<Sentence[]> => {
  const from = Math.max(start - PADDING, 0);
  const sound = await read(toSample(from), toSample(end + PADDING));
  return toSentences(shift(engine.recognize(sound, language), from), language);
};
