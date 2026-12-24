/** What one gray picture says about its quality. */
export interface PictureMeasures {
  /** From black to white. */
  light: number;
  /** Fine detail in the sharpest parts, so that a blurred background does not count. */
  detail: number;
}

const BLOCK = 32;
/** The sharpest tenth of the picture is what the camera is focused on. */
const FOCUS = 0.9;

const at = (values: ArrayLike<number>, index: number): number => values[index] ?? 0;

/** How much the pixels of a block differ from their neighbors. */
const blockDetail = (gray: Uint8Array, width: number, left: number, top: number): number => {
  let sum = 0;
  for (let row = top; row < top + BLOCK; row += 1) {
    for (let pixel = row * width + left; pixel < row * width + left + BLOCK; pixel += 1) {
      const neighbors =
        at(gray, pixel - 1) +
        at(gray, pixel + 1) +
        at(gray, pixel - width) +
        at(gray, pixel + width);
      sum += Math.abs(4 * at(gray, pixel) - neighbors);
    }
  }
  return sum / (BLOCK * BLOCK * 255);
};

const detailOf = (gray: Uint8Array, width: number, height: number): number => {
  const blocks: number[] = [];
  for (let top = 1; top + BLOCK < height; top += BLOCK) {
    for (let left = 1; left + BLOCK < width; left += BLOCK) {
      blocks.push(blockDetail(gray, width, left, top));
    }
  }
  return blocks.toSorted((one, other) => one - other)[Math.floor(blocks.length * FOCUS)] ?? 0;
};

const lightOf = (gray: Uint8Array): number => {
  let sum = 0;
  for (const value of gray) {
    sum += value;
  }
  return sum / (gray.length * 255);
};

export const measurePicture = (
  gray: Uint8Array,
  width: number,
  height: number,
): PictureMeasures => ({ detail: detailOf(gray, width, height), light: lightOf(gray) });
