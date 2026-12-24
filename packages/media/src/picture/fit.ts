interface Size {
  height: number;
  width: number;
}

/** Video formats need even sizes. */
const toEven = (value: number): number => Math.max(Math.round(value / 2) * 2, 2);

/** The size of a picture whose longer side is `longest`. */
export const fit = ({ height, width }: Size, longest: number): Size => {
  const scale = longest / Math.max(height, width);
  return { height: toEven(height * scale), width: toEven(width * scale) };
};
