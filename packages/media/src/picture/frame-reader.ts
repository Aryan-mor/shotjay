/** Cuts the raw output of ffmpeg into pictures of `size` bytes. A picture is only valid during `onFrame`. */
export const createFrameReader = (
  size: number,
  onFrame: (frame: Uint8Array) => void,
): ((part: Buffer) => void) => {
  const frame = new Uint8Array(size);
  let filled = 0;
  return (part) => {
    let position = 0;
    while (position < part.length) {
      const length = Math.min(size - filled, part.length - position);
      frame.set(part.subarray(position, position + length), filled);
      filled += length;
      position += length;
      if (filled === size) {
        onFrame(frame);
        filled = 0;
      }
    }
  };
};
