/** A gray picture made small, without its mean light, so that a flash does not look like movement. */
interface Layer {
  height: number;
  values: Float32Array;
  width: number;
}

/** A picture at two sizes: one to find a movement roughly, and one to find it exactly. */
export interface Outline {
  coarse: Layer;
  fine: Layer;
}

export interface Shift {
  down: number;
  right: number;
}

const FINE = 4;
const COARSE = 4;

const at = (values: ArrayLike<number>, index: number): number => values[index] ?? 0;

const shrink = (picture: ArrayLike<number>, width: number, height: number, by: number): Layer => {
  const small = { height: Math.floor(height / by), width: Math.floor(width / by) };
  const values = new Float32Array(small.width * small.height);
  for (let row = 0; row < small.height * by; row += 1) {
    const target = Math.floor(row / by) * small.width;
    for (let column = 0; column < small.width * by; column += 1) {
      const cell = target + Math.floor(column / by);
      values[cell] = at(values, cell) + at(picture, row * width + column) / (by * by);
    }
  }
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  return { ...small, values: values.map((value) => value - mean) };
};

export const outlineOf = (gray: Uint8Array, width: number, height: number): Outline => {
  const fine = shrink(gray, width, height, FINE);
  return { coarse: shrink(fine.values, fine.width, fine.height, COARSE), fine };
};

/** The mean difference of the part that both pictures show, if the second one is shifted back. */
const mismatch = (one: Layer, other: Layer, { down, right }: Shift): number => {
  const { height, width } = one;
  const [left, end] = [Math.max(0, -right), Math.min(width, width - right)];
  const [top, bottom] = [Math.max(0, -down), Math.min(height, height - down)];
  let sum = 0;
  for (let row = top; row < bottom; row += 1) {
    const start = row * width;
    const shifted = (row + down) * width + right;
    for (let column = left; column < end; column += 1) {
      sum += Math.abs(at(one.values, start + column) - at(other.values, shifted + column));
    }
  }
  return sum / ((end - left) * (bottom - top));
};

const search = (one: Layer, other: Layer, center: Shift, reach: number): Shift => {
  let best = center;
  let least = mismatch(one, other, center);
  for (let down = center.down - reach; down <= center.down + reach; down += 1) {
    for (let right = center.right - reach; right <= center.right + reach; right += 1) {
      const found = mismatch(one, other, { down, right });
      if (found < least) {
        best = { down, right };
        least = found;
      }
    }
  }
  return best;
};

/** Where between two pixels the lowest point is, from the mismatch at three places in a row. */
const betweenPixels = (before: number, best: number, after: number): number => {
  const slope = Math.max(before, after) - best;
  return slope <= 0 ? 0 : (before - after) / (2 * slope);
};

const COARSE_REACH = 6;
const FINE_REACH = 3;
/** The movement has to explain at least this much of the difference. Otherwise people moved. */
const EXPLAINS = 0.85;

const NONE: Shift = { down: 0, right: 0 };

/** How far the whole picture moved from one look to the next, as a share of its width. */
export const movementBetween = (before: Outline, now: Outline): Shift => {
  const rough = search(before.coarse, now.coarse, NONE, COARSE_REACH);
  const start = { down: rough.down * COARSE, right: rough.right * COARSE };
  const { down, right } = search(before.fine, now.fine, start, FINE_REACH);
  const mismatchAt = (shift: Shift): number => mismatch(before.fine, now.fine, shift);
  const least = mismatchAt({ down, right });
  if (least > mismatchAt(NONE) * EXPLAINS) {
    return NONE;
  }
  const { width } = now.fine;
  return {
    down:
      (down +
        betweenPixels(
          mismatchAt({ down: down - 1, right }),
          least,
          mismatchAt({ down: down + 1, right }),
        )) /
      width,
    right:
      (right +
        betweenPixels(
          mismatchAt({ down, right: right - 1 }),
          least,
          mismatchAt({ down, right: right + 1 }),
        )) /
      width,
  };
};
