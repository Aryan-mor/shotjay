/** Where the beats of a song are, in seconds. */
export type BeatGrid = readonly number[];

const spacingAt = (beats: BeatGrid, index: number): number =>
  (beats[index + 1] ?? 0) - (beats[index] ?? 0);

/** The time of a beat. Between two beats, and before the first and after the last, it is estimated. */
export const timeOfBeat = (beats: BeatGrid, position: number): number => {
  const index = Math.min(Math.max(Math.floor(position), 0), beats.length - 2);
  return (beats[index] ?? 0) + (position - index) * spacingAt(beats, index);
};

export const nearestBeat = (beats: BeatGrid, time: number): number => {
  let nearest = 0;
  for (const [index, beat] of beats.entries()) {
    if (Math.abs(beat - time) < Math.abs((beats[nearest] ?? 0) - time)) {
      nearest = index;
    }
  }
  return nearest;
};
