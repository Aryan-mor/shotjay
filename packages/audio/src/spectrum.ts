/** The strength of each frequency in a part of a sound. The length has to be a power of two. */
export const createSpectrum = (size: number) => {
  const window = Float64Array.from(
    { length: size },
    (_, index) => 0.5 - 0.5 * Math.cos((2 * Math.PI * index) / size),
  );
  const bits = Math.log2(size);
  const order = Uint32Array.from({ length: size }, (_, index) => {
    let reversed = 0;
    for (let bit = 0; bit < bits; bit += 1) {
      reversed = (reversed << 1) | ((index >> bit) & 1);
    }
    return reversed;
  });
  const real = new Float64Array(size);
  const imaginary = new Float64Array(size);

  const transform = (): void => {
    for (let half = 1; half < size; half *= 2) {
      const angle = -Math.PI / half;
      for (let offset = 0; offset < half; offset += 1) {
        const cos = Math.cos(angle * offset);
        const sin = Math.sin(angle * offset);
        for (let index = offset; index < size; index += 2 * half) {
          const other = index + half;
          const otherReal = real[other] ?? 0;
          const otherImaginary = imaginary[other] ?? 0;
          const turnedReal = otherReal * cos - otherImaginary * sin;
          const turnedImaginary = otherReal * sin + otherImaginary * cos;
          const ownReal = real[index] ?? 0;
          const ownImaginary = imaginary[index] ?? 0;
          real[other] = ownReal - turnedReal;
          imaginary[other] = ownImaginary - turnedImaginary;
          real[index] = ownReal + turnedReal;
          imaginary[index] = ownImaginary + turnedImaginary;
        }
      }
    }
  };

  return (samples: Float32Array, start: number): Float64Array => {
    for (let index = 0; index < size; index += 1) {
      const from = order[index] ?? 0;
      real[index] = (samples[start + from] ?? 0) * (window[from] ?? 0);
      imaginary[index] = 0;
    }
    transform();
    return Float64Array.from({ length: size / 2 }, (_, index) =>
      Math.hypot(real[index] ?? 0, imaginary[index] ?? 0),
    );
  };
};
