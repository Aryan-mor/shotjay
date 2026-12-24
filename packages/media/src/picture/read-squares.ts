import { readFile } from "node:fs/promises";
import { runTool, toolInput } from "../run-tool";

const COLORS = 3;

/** Reads JPEG pictures as RGB squares, one after the other. Their shape is not kept. */
export const readSquares = async (files: readonly string[], side: number): Promise<Uint8Array> => {
  const pictures = await Promise.all(files.map((file) => readFile(file)));
  const squares = await runTool(
    "ffmpeg",
    [
      ...[
        "-v",
        "error",
        "-f",
        "image2pipe",
        "-c:v",
        "mjpeg",
        "-i",
        "-",
        "-fps_mode",
        "passthrough",
      ],
      ...["-vf", `scale=${side}:${side}:flags=bilinear,format=rgb24`, "-f", "rawvideo", "-"],
    ],
    { input: Buffer.concat(pictures) },
  );
  if (squares.length !== files.length * side * side * COLORS) {
    throw new Error("The thumbnails of this file could not be read");
  }
  return squares;
};

/** Reads one picture of any kind that the app knows as an RGB square. */
export const readSquare = async (file: string, side: number): Promise<Uint8Array> => {
  const square = await runTool("ffmpeg", [
    ...["-v", "error", "-i", toolInput(file), "-frames:v", "1"],
    ...["-vf", `scale=${side}:${side}:flags=bilinear,format=rgb24`, "-f", "rawvideo", "-"],
  ]);
  if (square.length !== side * side * COLORS) {
    throw new Error("This picture could not be read");
  }
  return square;
};
