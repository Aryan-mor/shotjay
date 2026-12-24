import type { FileHandle } from "node:fs/promises";
import {
  frameRateSchema,
  millisecondsSchema,
  type FrameRate,
  type Milliseconds,
} from "@packages/db/files/file-schema";
import { cameraName } from "./camera-name";
import type { MediaDetails } from "./file-details";
import { pictureOf, probeFile, type Probe, type ProbedStream } from "./probe";
import { readSonyMetadata } from "./sony-metadata";

/** Cameras without a set clock write 1904 or 1970. */
const FIRST_REAL_YEAR = 1990;

const frameRateOf = ({
  avg_frame_rate: average,
  r_frame_rate: base,
}: ProbedStream): FrameRate | null =>
  frameRateSchema.safeParse(average).data ?? frameRateSchema.safeParse(base).data ?? null;

const durationOf = ({ format }: Probe, stream: ProbedStream): Milliseconds | null => {
  const seconds = format.duration ?? stream.duration;
  return seconds === undefined ? null : millisecondsSchema.parse(Math.round(seconds * 1000));
};

const DJI_MODEL = /^DJI (?!DEFAULT)(.+)$/;

const cameraOf = ({ format: { tags }, streams }: Probe): null | string => {
  const model = tags["com.apple.quicktime.model"] ?? tags["com.android.model"];
  if (model) {
    return cameraName(tags["com.apple.quicktime.make"] ?? tags["com.android.manufacturer"], model);
  }
  const djiModel = DJI_MODEL.exec(tags.encoder ?? "")?.[1];
  if (djiModel) {
    return `DJI ${djiModel}`;
  }
  const handlers = streams.map(({ tags: { handler_name: handler = "" } }) => handler.trim());
  return ["DJI", "GoPro"].find((maker) => handlers.some((name) => name.startsWith(maker))) ?? null;
};

const capturedAtOf = ({ format: { tags } }: Probe): Date | null => {
  const date = new Date(tags["com.apple.quicktime.creationdate"] ?? tags.creation_time ?? "");
  return date.getFullYear() >= FIRST_REAL_YEAR ? date : null;
};

export const readVideoDetails = async (path: string, file: FileHandle): Promise<MediaDetails> => {
  const probe = await probeFile(path);
  const { size, stream } = pictureOf(probe);
  const sony = await readSonyMetadata(file);
  return {
    camera: sony?.camera ?? cameraOf(probe),
    capturedAt: sony?.capturedAt ?? capturedAtOf(probe),
    detectedProfile: sony?.detectedProfile ?? null,
    duration: durationOf(probe, stream),
    frameRate: frameRateOf(stream),
    hasSound: probe.streams.some(({ codec_type: type }) => type === "audio"),
    pixelFormat: stream.pix_fmt ?? null,
    videoCodec: stream.codec_name ?? null,
    ...size,
  };
};
