import { probeFile } from "./probe";

/** The timecode that the camera gave the first frame, such as "18:35:27:12". Null without one. */
export const readTimecode = async (file: string): Promise<null | string> => {
  const { format, streams } = await probeFile(file);
  const inStream = streams.find(({ tags }) => tags.timecode)?.tags.timecode;
  return format.tags.timecode ?? inStream ?? null;
};
