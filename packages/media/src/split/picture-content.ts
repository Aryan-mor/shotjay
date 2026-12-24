/** What a key frame shows, in a form that can be compared quickly. */
export interface PictureContent {
  /** How much of the picture has each of 64 colors. */
  colors: Float32Array;
  /** The light of each part of the picture, compared to the whole. */
  layout: Float32Array;
  /** How much fine detail it has. A blurred picture has little. */
  detail: number;
}

export const CONTENT_WIDTH = 96;
export const CONTENT_HEIGHT = 54;
export const CONTENT_SIZE = CONTENT_WIDTH * CONTENT_HEIGHT * 3;

const LEVELS = 4;
const LEVEL_SIZE = 256 / LEVELS;
const CELL = 6;
const COLUMNS = CONTENT_WIDTH / CELL;
const ROWS = CONTENT_HEIGHT / CELL;
const PIXELS = CONTENT_WIDTH * CONTENT_HEIGHT;

const at = (values: ArrayLike<number>, index: number): number => values[index] ?? 0;

const lightOf = (rgb: Uint8Array): Float32Array => {
  const light = new Float32Array(PIXELS);
  for (let pixel = 0; pixel < PIXELS; pixel += 1) {
    const start = pixel * 3;
    light[pixel] = 0.3 * at(rgb, start) + 0.59 * at(rgb, start + 1) + 0.11 * at(rgb, start + 2);
  }
  return light;
};

const colorsOf = (rgb: Uint8Array): Float32Array => {
  const colors = new Float32Array(LEVELS ** 3);
  const levelAt = (index: number): number => Math.floor(at(rgb, index) / LEVEL_SIZE);
  for (let start = 0; start < CONTENT_SIZE; start += 3) {
    const color = (levelAt(start) * LEVELS + levelAt(start + 1)) * LEVELS + levelAt(start + 2);
    colors[color] = at(colors, color) + 1 / PIXELS;
  }
  return colors;
};

const layoutOf = (light: Float32Array): Float32Array => {
  const layout = new Float32Array(COLUMNS * ROWS);
  for (let pixel = 0; pixel < PIXELS; pixel += 1) {
    const column = Math.floor((pixel % CONTENT_WIDTH) / CELL);
    const cell = Math.floor(pixel / CONTENT_WIDTH / CELL) * COLUMNS + column;
    layout[cell] = at(layout, cell) + at(light, pixel) / (CELL * CELL * 255);
  }
  const mean = layout.reduce((sum, value) => sum + value, 0) / layout.length;
  return layout.map((value) => value - mean);
};

const detailOf = (light: Float32Array): number => {
  let sum = 0;
  for (let pixel = CONTENT_WIDTH; pixel < PIXELS - CONTENT_WIDTH; pixel += 1) {
    const neighbors =
      at(light, pixel - 1) +
      at(light, pixel + 1) +
      at(light, pixel - CONTENT_WIDTH) +
      at(light, pixel + CONTENT_WIDTH);
    sum += Math.abs(4 * at(light, pixel) - neighbors);
  }
  return sum / PIXELS;
};

/** Describes an RGB picture of `CONTENT_WIDTH` by `CONTENT_HEIGHT`. */
export const describePicture = (rgb: Uint8Array): PictureContent => {
  const light = lightOf(rgb);
  return { colors: colorsOf(rgb), detail: detailOf(light), layout: layoutOf(light) };
};

const difference = (one: Float32Array, other: Float32Array): number =>
  one.reduce((sum, value, index) => sum + Math.abs(value - at(other, index)), 0);

/** From 0 for the same colors to 1 for none in common. Moving the camera changes it little. */
export const colorDifference = (one: PictureContent, other: PictureContent): number =>
  difference(one.colors, other.colors) / 2;

const alike = (one: Float32Array, other: Float32Array): number =>
  one.reduce((sum, value, index) => sum + value * at(other, index), 0);

/**
 * From 0 for the same layout of light and dark to 2 for the opposite. Moving the camera changes it a
 * lot, and a light that gets brighter does not.
 */
export const layoutDifference = (one: PictureContent, other: PictureContent): number => {
  const size = Math.sqrt(alike(one.layout, one.layout) * alike(other.layout, other.layout));
  return size === 0 ? 0 : 1 - alike(one.layout, other.layout) / size;
};
