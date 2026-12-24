export const SOUND_RATE = 8000;
/** One channel with 16 bits for each value. */
export const SOUND_ARGS = ["-ac", "1", "-ar", String(SOUND_RATE), "-f", "s16le"];

const BYTES = 2;
const LOUDEST = 32_768;
/** Quieter than anything a camera records. */
const SILENCE = -90;

/** The mean loudness of a stretch in decibels, where 0 is the loudest possible sound. */
export const loudnessOf = (sound: Buffer, start: number, end: number): number => {
  const positionOf = (time: number): number =>
    Math.min(Math.round((time / 1000) * SOUND_RATE) * BYTES, sound.length - (sound.length % BYTES));
  const [from, to] = [positionOf(start), positionOf(end)];
  let sum = 0;
  for (let position = from; position < to; position += BYTES) {
    sum += (sound.readInt16LE(position) / LOUDEST) ** 2;
  }
  const power = sum / Math.max((to - from) / BYTES, 1);
  return Math.min(Math.max(10 * Math.log10(power), SILENCE), 0);
};
