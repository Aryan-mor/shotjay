/** A rate such as "30000/1001": so many frames in so many seconds. */
export const rateParts = (rate: string): { frames: number; per: number } => {
  const [frames = 0, per = 1] = rate.split("/").map(Number);
  return { frames, per };
};
