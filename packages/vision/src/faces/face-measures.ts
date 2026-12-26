import type { Landmarks, Picture } from "./face";

/** How sharp a face is: the variance of its Laplacian. A blurred face has few edges. */
export const faceSharpness = ({ data, height, width }: Picture): number => {
  const gray = new Float64Array(width * height);
  for (let index = 0; index < gray.length; index += 1) {
    const at = index * 3;
    gray[index] = ((data[at] ?? 0) + (data[at + 1] ?? 0) + (data[at + 2] ?? 0)) / 3;
  }
  const at = (index: number): number => gray[index] ?? 0;
  let sum = 0;
  let squares = 0;
  let count = 0;
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const here = y * width + x;
      const edge = at(here - 1) + at(here + 1) + at(here - width) + at(here + width) - 4 * at(here);
      sum += edge;
      squares += edge * edge;
      count += 1;
    }
  }
  return count === 0 ? 0 : squares / count - (sum / count) ** 2;
};

/** How far the head is turned: 0 when the nose is between the eyes, 0.5 when it is below one. */
export const faceTurn = ([first, second, [noseX, noseY]]: Landmarks): number => {
  const [x, y] = first;
  const dx = second[0] - x;
  const dy = second[1] - y;
  return Math.abs(((noseX - x) * dx + (noseY - y) * dy) / (dx * dx + dy * dy) - 0.5);
};
