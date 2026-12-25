import type { Picture } from "./face";

/** The same picture, `factor` times smaller. Each point is the average of the ones it covers. */
export const shrinkPicture = ({ data, height, width }: Picture, factor: number): Picture => {
  const smallWidth = Math.floor(width / factor);
  const smallHeight = Math.floor(height / factor);
  const small = new Uint8Array(smallWidth * smallHeight * 3);
  const sums = new Float64Array(small.length);
  const counts = new Uint32Array(smallWidth * smallHeight);
  for (let y = 0; y < height; y += 1) {
    const row = Math.min(Math.floor(y / factor), smallHeight - 1);
    for (let x = 0; x < width; x += 1) {
      const cell = row * smallWidth + Math.min(Math.floor(x / factor), smallWidth - 1);
      const from = (y * width + x) * 3;
      counts[cell] = (counts[cell] ?? 0) + 1;
      for (let color = 0; color < 3; color += 1) {
        sums[cell * 3 + color] = (sums[cell * 3 + color] ?? 0) + (data[from + color] ?? 0);
      }
    }
  }
  for (let index = 0; index < small.length; index += 1) {
    small[index] = Math.round((sums[index] ?? 0) / (counts[Math.floor(index / 3)] ?? 1));
  }
  return { data: small, height: smallHeight, width: smallWidth };
};
