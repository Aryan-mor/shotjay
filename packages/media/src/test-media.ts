import { appendFile, readFile, writeFile } from "node:fs/promises";
import { runTool } from "./run-tool";

/** Small files for tests, so that no private footage enters the repository. */

/** `seed` changes the picture, so that two clips are not the same file. */
export const makeClip = async (file: string, seed = 0): Promise<void> => {
  await runTool("ffmpeg", [
    ...["-v", "error", "-y"],
    ...["-f", "lavfi", "-i", `testsrc2=size=320x180:rate=30000/1001:duration=1,hue=h=${seed}`],
    ...["-f", "lavfi", "-i", "sine=duration=1"],
    ...["-c:v", "mpeg4", "-c:a", "aac", "-shortest", file],
  ]);
};

export const makePhoto = async (file: string, seed = 0): Promise<void> => {
  const source = `testsrc2=size=320x180:rate=1:duration=1,hue=h=${seed}`;
  await runTool("ffmpeg", [
    ...["-v", "error", "-y", "-f", "lavfi", "-i", source],
    ...["-frames:v", "1", "-update", "1", file],
  ]);
};

/** A made-up description in the form that Sony cameras write. */
export const sonyXml = (gamma: string): string => `<?xml version="1.0" encoding="UTF-8"?>
<NonRealTimeMeta lastUpdate="2024-05-01T10:00:20+02:00">
  <CreationDate value="2024-05-01T10:00:00+02:00"/>
  <Device manufacturer="Sony" modelName="ILCE-7M4" serialNo="4294967295"/>
  <Item name="CaptureGammaEquation" value="${gamma}"/>
</NonRealTimeMeta>`;

const BOX_HEADER_LENGTH = 8;

/** Adds the description to a clip in a "meta" box, where the cameras put it. */
export const addSonyMetadata = async (file: string, gamma: string): Promise<void> => {
  const content = Buffer.from(sonyXml(gamma));
  const header = Buffer.alloc(BOX_HEADER_LENGTH);
  header.writeUInt32BE(content.length + BOX_HEADER_LENGTH);
  header.write("meta", 4, "latin1");
  await appendFile(file, Buffer.concat([header, content]));
};

const ASCII = 2;
const SHORT = 3;
const LONG = 4;
const TIFF_START = Buffer.from([0x4d, 0x4d, 0, 42, 0, 0, 0, 8]);
const ENTRY_LENGTH = 12;

interface ExifEntry {
  tag: number;
  type?: typeof LONG | typeof SHORT;
  value: number | string;
}

/** One directory of an EXIF block: a row of entries, and then the texts they point to. */
const exifDirectory = (position: number, entries: readonly ExifEntry[]): Buffer => {
  const head = Buffer.alloc(2 + entries.length * ENTRY_LENGTH + 4);
  head.writeUInt16BE(entries.length, 0);
  const texts: Buffer[] = [];
  let textPosition = position + head.length;
  for (const [index, { tag, type = ASCII, value }] of entries.entries()) {
    const entry = 2 + index * ENTRY_LENGTH;
    const text = typeof value === "string" ? Buffer.from(`${value}\0`, "latin1") : undefined;
    head.writeUInt16BE(tag, entry);
    head.writeUInt16BE(type, entry + 2);
    head.writeUInt32BE(text?.length ?? 1, entry + 4);
    if (text) {
      head.writeUInt32BE(textPosition, entry + 8);
      texts.push(text);
      textPosition += text.length;
    } else if (type === SHORT) {
      head.writeUInt16BE(Number(value), entry + 8);
    } else {
      head.writeUInt32BE(Number(value), entry + 8);
    }
  }
  return Buffer.concat([head, ...texts]);
};

interface PhotoDescription {
  maker: string;
  model: string;
  offset: string;
  orientation: number;
  takenAt: string;
}

/** Puts a description into a JPEG, in the form that cameras use (EXIF). */
export const addExif = async (
  file: string,
  { maker, model, offset, orientation, takenAt }: PhotoDescription,
): Promise<void> => {
  const main = (datesPosition: number): Buffer =>
    exifDirectory(TIFF_START.length, [
      { tag: 0x01_0f, value: maker },
      { tag: 0x01_10, value: model },
      { tag: 0x01_12, type: SHORT, value: orientation },
      { tag: 0x87_69, type: LONG, value: datesPosition },
    ]);
  const datesPosition = TIFF_START.length + main(0).length;
  const dates = exifDirectory(datesPosition, [
    { tag: 0x90_03, value: takenAt },
    { tag: 0x90_11, value: offset },
  ]);
  const content = Buffer.concat([Buffer.from("Exif\0\0"), TIFF_START, main(datesPosition), dates]);
  const segment = Buffer.from([0xff, 0xe1, 0, 0]);
  segment.writeUInt16BE(content.length + 2, 2);

  const photo = await readFile(file);
  await writeFile(file, Buffer.concat([photo.subarray(0, 2), segment, content, photo.subarray(2)]));
};

/** Three takes of 3 seconds with hard cuts. In the middle one, the last 1.5 seconds are blurred. */
export const makeFilm = async (file: string, seed = 0): Promise<void> => {
  const take = (source: string): string[] => ["-f", "lavfi", "-t", "3", "-i", source];
  await runTool("ffmpeg", [
    ...["-v", "error", "-y", ...take("testsrc2=size=640x360:rate=25")],
    ...take("mandelbrot=size=640x360:rate=25:start_scale=0.02"),
    ...take("smptehdbars=size=640x360:rate=25"),
    ...["-f", "lavfi", "-i", "sine=duration=9", "-filter_complex"],
    `[1]gblur=sigma=12:enable='gte(t,1.5)'[b];[0][b][2]concat=n=3,hue=h=${seed},format=yuv420p[v]`,
    ...["-map", "[v]", "-map", "3:a", "-c:v", "libx264", "-preset", "ultrafast", "-g", "12"],
    ...["-c:a", "aac", file],
  ]);
};

/** The small version that a Sony camera writes next to a clip. */
export const makeSmallVersion = async (clip: string, file: string): Promise<void> => {
  await runTool("ffmpeg", ["-v", "error", "-y", "-i", clip, "-vf", "scale=320:-2", file]);
};

/** A photo with one color, for example "red". */
export const makeColor = async (file: string, color: string): Promise<void> => {
  await runTool("ffmpeg", [
    ...["-v", "error", "-y", "-f", "lavfi", "-i", `color=${color}:size=320x180:duration=1`],
    ...["-frames:v", "1", "-update", "1", file],
  ]);
};
