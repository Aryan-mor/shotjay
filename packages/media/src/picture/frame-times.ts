import type { Milliseconds } from "@packages/db/files/file-schema";
import { millisecondsSchema } from "@packages/db/files/file-schema";

/** Put this after a filter, and ffmpeg writes a message with the time of each picture. */
export const TELL_TIMES = "showinfo";

const TIME = /\bpts_time:(-?[\d.]+)/;

export const toMilliseconds = (seconds: number): Milliseconds =>
  millisecondsSchema.parse(Math.max(Math.round(seconds * 1000), 0));

/** The time in a message of `TELL_TIMES`, or undefined for any other message. */
const timeIn = (line: string): Milliseconds | undefined => {
  const seconds = line.includes(TELL_TIMES) ? TIME.exec(line)?.[1] : undefined;
  return seconds === undefined ? undefined : toMilliseconds(Number(seconds));
};

/** Collects the times from the messages of `TELL_TIMES`. */
export const createTimeReader = () => {
  const times: Milliseconds[] = [];
  return {
    onMessage: (line: string): boolean => {
      const time = timeIn(line);
      if (time !== undefined) {
        times.push(time);
      }
      return line.includes(TELL_TIMES);
    },
    times,
  };
};
