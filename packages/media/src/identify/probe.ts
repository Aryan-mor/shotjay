import { z } from "zod";
import { runTool, toolInput } from "../run-tool";

const tagsSchema = z.record(z.string(), z.string()).default({});

/* eslint-disable @typescript-eslint/naming-convention -- these are the names ffprobe uses */
const streamSchema = z.object({
  avg_frame_rate: z.string().optional(),
  codec_name: z.string().optional(),
  codec_type: z.string().optional(),
  disposition: z.object({ attached_pic: z.number().default(0) }).optional(),
  duration: z.coerce.number().optional(),
  height: z.number().optional(),
  pix_fmt: z.string().optional(),
  r_frame_rate: z.string().optional(),
  side_data_list: z.array(z.object({ rotation: z.number().optional() })).default([]),
  tags: tagsSchema,
  width: z.number().optional(),
});
/* eslint-enable @typescript-eslint/naming-convention */
export type ProbedStream = z.infer<typeof streamSchema>;

const probeSchema = z.object({
  format: z.object({ duration: z.coerce.number().optional(), tags: tagsSchema }),
  streams: z.array(streamSchema),
});
export type Probe = z.infer<typeof probeSchema>;

const PROBE_ARGS = ["-v", "error", "-show_format", "-show_streams", "-of", "json"];

export const probeFile = async (file: string): Promise<Probe> => {
  const output = await runTool("ffprobe", [...PROBE_ARGS, toolInput(file)]);
  return probeSchema.parse(JSON.parse(output.toString("utf8")));
};

const QUARTER_TURN = 90;
const HALF_TURN = 180;

/** Width and height as they are seen, after the rotation a phone writes into the file. */
const shownSize = ({
  height = 0,
  side_data_list: sideData,
  width = 0,
}: ProbedStream): { height: number; width: number } => {
  const rotation = sideData.find((item) => item.rotation !== undefined)?.rotation ?? 0;
  const isTurned = Math.abs(rotation) % HALF_TURN === QUARTER_TURN;
  return isTurned ? { height: width, width: height } : { height, width };
};

/** The picture of the file. A cover or a preview inside a video is not it. */
export const pictureOf = ({
  streams,
}: Probe): { size: { height: number; width: number }; stream: ProbedStream } => {
  const stream = streams.find(
    ({ codec_type: type, disposition }) => type === "video" && disposition?.attached_pic !== 1,
  );
  if (!stream?.width || !stream.height) {
    throw new Error("This file has no picture, or it is damaged");
  }
  return { size: shownSize(stream), stream };
};
