import type { ColorProfile } from "@packages/db/files/color-profile";

type Rgb = readonly [number, number, number];

const map = ([red, green, blue]: Rgb, change: (value: number) => number): Rgb => [
  change(red),
  change(green),
  change(blue),
];

/** Rec.709 screens show a linear value to the power of 1 / 2.4. */
const SCREEN_GAMMA = 2.4;

/** Brings bright values down softly. Without it, a bright sky would be plain white. */
const KNEE = 0.7;
const rollOff = (value: number): number =>
  value <= KNEE ? value : 1 - (1 - KNEE) * Math.exp(-(value - KNEE) / (1 - KNEE));

const toScreen = (linear: number): number => rollOff(Math.max(linear, 0)) ** (1 / SCREEN_GAMMA);

/** Sony's published S-Log3 formula. */
const sLog3ToLinear = (value: number): number => {
  const code = value * 1023;
  return code >= 171.210_294_692_9
    ? 10 ** ((code - 420) / 261.5) * 0.19 - 0.01
    : ((code - 95) * 0.011_25) / (171.210_294_692_9 - 95);
};

/** From S-Gamut3.Cine to Rec.709. */
const sGamutToRec709 = ([red, green, blue]: Rgb): Rgb => [
  1.626_947_4 * red - 0.540_138_6 * green - 0.086_808_8 * blue,
  -0.178_515_5 * red + 1.417_940_9 * green - 0.239_425_4 * blue,
  -0.044_436_1 * red - 0.195_919_9 * green + 1.240_356_1 * blue,
];

/** S-Log3 is exposed darker than it should look. */
const S_LOG3_GAIN = 1.4;

/** DJI has no public formula for this profile, so these values were set by eye. */
const DJI_FLAT = { black: 0.06, gain: 1.05, gamma: 2.3, range: 0.9 };
const djiFlatToLinear = (value: number): number =>
  Math.min(Math.max((value - DJI_FLAT.black) / DJI_FLAT.range, 0), 1) ** DJI_FLAT.gamma *
  DJI_FLAT.gain;

const correctDjiFlat = (color: Rgb): Rgb => map(color, (value) => toScreen(djiFlatToLinear(value)));

const correctSLog3 = (color: Rgb): Rgb =>
  map(sGamutToRec709(map(color, sLog3ToLinear)), (value) => toScreen(value * S_LOG3_GAIN));

export type FlatProfile = Exclude<ColorProfile, "normal">;

/** Turn a flat picture into one that looks normal on a screen. All values go from 0 to 1. */
export const CORRECTIONS: Record<FlatProfile, (color: Rgb) => Rgb> = {
  "dji-flat": correctDjiFlat,
  "s-log3": correctSLog3,
};
