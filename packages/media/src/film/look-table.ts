import type { Look } from "@packages/film/vocabulary";

type Color = readonly [red: number, green: number, blue: number];

/** What a shot is like before its look, from 0 to 1. */
export interface Levels {
  /** What counts as black and as white. */
  high: number;
  low: number;
  middle: number;
}

const STEPS = 33;

const clamp = (value: number): number => Math.min(Math.max(value, 0), 1);
const mix = (one: number, other: number, part: number): number => one + (other - one) * part;
const brightness = ([red, green, blue]: Color): number =>
  0.299 * red + 0.587 * green + 0.114 * blue;
const mixColors = (one: Color, other: Color, part: number): Color => [
  mix(one[0], other[0], part),
  mix(one[1], other[1], part),
  mix(one[2], other[2], part),
];
const grayOf = (color: Color): Color => {
  const gray = brightness(color);
  return [gray, gray, gray];
};

interface Tone {
  /** How dark a dark shot may stay in its middle. */
  goal: number;
  contrast: number;
  /** Whether the shot is stretched from its darkest to its brightest point. */
  isStretched: boolean;
}

const SOFT: Tone = { contrast: 0.2, goal: 0.2, isStretched: false };
const HARD: Tone = { contrast: 0.4, goal: 0.24, isStretched: true };

const TONES: Record<Look, Tone> = {
  cold: HARD,
  dream: { ...SOFT, contrast: 0.08, goal: 0.26 },
  faded: { ...SOFT, contrast: 0.05, goal: 0.24 },
  fire: HARD,
  natural: { ...SOFT, contrast: 0.28, goal: 0.18 },
  "night-vision": HARD,
  noir: HARD,
  "old-film": { ...HARD, contrast: 0.45, goal: 0.42 },
  warm: SOFT,
};

const WHITE = 0.92;

/** Brings the brightness of each shot to about the same place, so that a cut does not jump. */
const toneCurve = (levels: Levels, { contrast, goal, isStretched }: Tone) => {
  const low = isStretched ? levels.low : 0;
  const most = isStretched ? 4 : 1.6;
  const gain = Math.min(Math.max(WHITE / Math.max(levels.high - low, 0.15), 1), most);
  const middle = clamp((levels.middle - low) * gain);
  const isDark = middle < goal;
  const power = isDark ? Math.max(Math.log(goal) / Math.log(Math.max(middle, 0.02)), 0.62) : 1;
  return (value: number): number => {
    const curved = clamp((value - low) * gain) ** power;
    return clamp(curved + contrast * curved * (1 - curved) * (2 * curved - 1));
  };
};

/** Shadows in one color and highlights in another. */
const twoColors =
  (shadow: Color, light: Color, part: number) =>
  (color: Color): Color =>
    mixColors(color, mixColors(shadow, light, clamp(brightness(color) * 1.12)), part);

const warm =
  (strength: number, blacks: number) =>
  (color: Color): Color => {
    const light = brightness(color);
    const soft = mixColors(grayOf(color), color, 0.94);
    return [
      mix(blacks, 1, soft[0]) * (1 + 0.05 * strength * light),
      mix(blacks, 1, soft[1]),
      mix(blacks * 1.25, 1, soft[2]) * (1 - 0.13 * strength * light),
    ];
  };

const oldFilm = (color: Color): Color => {
  const gray = brightness(color);
  return [mix(0.05, 1, gray), mix(0.04, 0.94, gray), mix(0.02, 0.8, gray)];
};

const GRADES: Record<Look, (color: Color) => Color> = {
  cold: twoColors([0.015, 0.086, 0.235], [0.667, 0.925, 1], 0.88),
  dream: warm(1.1, 0.035),
  faded: (color) => {
    const [red, green, blue] = mixColors(grayOf(color), color, 0.72);
    return [mix(0.075, 0.95, red), mix(0.07, 0.94, green), mix(0.075, 0.88, blue)];
  },
  fire: twoColors([0.243, 0.016, 0.055], [1, 0.808, 0.47], 0.88),
  natural: (color) => color,
  "night-vision": twoColors([0, 0.05, 0.01], [0.5, 1, 0.5], 0.8),
  noir: (color) => {
    const gray = brightness(color);
    return [gray, gray * 0.99, gray * 0.97];
  },
  "old-film": oldFilm,
  warm: warm(1, 0.018),
};

/** The look of one shot as a `.cube` table for ffmpeg. Red changes fastest. */
export const lookTable = (look: Look, levels: Levels): string => {
  const curve = toneCurve(levels, TONES[look]);
  const grade = GRADES[look];
  const steps = Array.from({ length: STEPS }, (_, step) => curve(step / (STEPS - 1)));
  const rows = steps.flatMap((blue) =>
    steps.flatMap((green) =>
      steps.map((red) =>
        grade([red, green, blue])
          .map((value) => clamp(value).toFixed(5))
          .join(" "),
      ),
    ),
  );
  return `LUT_3D_SIZE ${STEPS}\n${rows.join("\n")}\n`;
};

/** From small pictures of the shot, as red, green and blue bytes. */
export const measureLevels = (pixels: Uint8Array): Levels => {
  const lights: number[] = [];
  const brightest: number[] = [];
  for (let index = 0; index + 2 < pixels.length; index += 3) {
    const color: Color = [
      (pixels[index] ?? 0) / 255,
      (pixels[index + 1] ?? 0) / 255,
      (pixels[index + 2] ?? 0) / 255,
    ];
    lights.push(brightness(color));
    brightest.push(Math.max(...color));
  }
  const at = (values: readonly number[], part: number, otherwise: number): number =>
    values.toSorted((one, other) => one - other)[Math.floor((values.length - 1) * part)] ??
    otherwise;
  return { high: at(brightest, 0.98, 1), low: at(lights, 0.02, 0), middle: at(lights, 0.5, 0.4) };
};
