import path from "node:path";

/** One stretch of a reel, as an export needs it. Times are in milliseconds. */
export interface ExportItem {
  best: null | { end: number; start: number };
  duration: null | number;
  end: number;
  /** Such as "60000/1001". */
  frameRate: null | string;
  hasSound: boolean;
  kind: "photo" | "video";
  name: string;
  path: string;
  start: number;
  /** Of the first frame. An editor counts from it, so a time without it lands in another place. */
  timecode: null | string;
}

export interface ExportReel {
  items: readonly ExportItem[];
  name: string;
  note: string;
}

const SECOND = 1000;
/** Used for photos, and for a video that does not say its rate. */
const DEFAULT_RATE = 25;
/** A photo has no length of its own, so a timeline shows it this long. */
export const PHOTO_LENGTH = 5000;

const seconds = (milliseconds: number): number => milliseconds / SECOND;

const rowOf = ({ best, end, frameRate, name, path, start }: ExportItem, index: number) => ({
  bestEnd: best && seconds(best.end),
  bestStart: best && seconds(best.start),
  end: seconds(end),
  frameRate,
  name,
  order: index + 1,
  path,
  start: seconds(start),
});

export const toJson = ({ items, name, note }: ExportReel): string =>
  JSON.stringify({ name, note, items: items.map(rowOf) }, null, 2);

const CSV_COLUMNS = ["order", "path", "start", "end", "frameRate", "bestStart", "bestEnd"] as const;

const cell = (value: null | number | string): string =>
  `"${String(value ?? "").replaceAll('"', '""')}"`;

/** With a mark at the start, so that Excel reads Persian paths as UTF-8. */
export const toCsv = ({ items }: ExportReel): string => {
  const rows = items
    .map(rowOf)
    .map((row) => CSV_COLUMNS.map((column) => cell(row[column])).join(","));
  return `\uFEFF${[CSV_COLUMNS.join(","), ...rows].join("\r\n")}\r\n`;
};

const rateOf = (frameRate: null | string): number => {
  const [frames, per] = (frameRate ?? "").split("/").map(Number);
  return frames && per ? frames / per : DEFAULT_RATE;
};

/** Counts the frames up to a timecode. A `;` before the frames means drop-frame counting. */
export const timecodeFrames = (timecode: string, rate: number): number => {
  const [hours = 0, minutes = 0, secondsPart = 0, frames = 0] = timecode.split(/[:;.]/).map(Number);
  const nominal = Math.round(rate);
  const counted = ((hours * 60 + minutes) * 60 + secondsPart) * nominal + frames;
  if (!timecode.includes(";")) {
    return counted;
  }
  // Two numbers of each 30 are left out every minute, but not every tenth one.
  const allMinutes = hours * 60 + minutes;
  return counted - (nominal / 15) * (allMinutes - Math.floor(allMinutes / 10));
};

/* eslint-disable @typescript-eslint/naming-convention -- these are the names OpenTimelineIO uses */
const time = (value: number, rate: number) => ({
  OTIO_SCHEMA: "RationalTime.1",
  rate,
  value,
});

const range = (start: number, length: number, rate: number) => ({
  OTIO_SCHEMA: "TimeRange.1",
  duration: time(length, rate),
  start_time: time(start, rate),
});

/** The stretch of an item in whole frames of its own rate. */
const framesOf = ({ duration, end, frameRate, kind, start, timecode }: ExportItem) => {
  const rate = rateOf(kind === "video" ? frameRate : null);
  const count = (milliseconds: number): number => Math.round(seconds(milliseconds) * rate);
  const first = timecode ? timecodeFrames(timecode, rate) : 0;
  const isPhoto = kind === "photo";
  const length = isPhoto ? count(PHOTO_LENGTH) : Math.max(count(end) - count(start), 1);
  const from = isPhoto ? 0 : count(start);
  return {
    available: range(first, isPhoto ? length : count(duration ?? end), rate),
    length,
    rate,
    used: range(first + from, length, rate),
  };
};

const clipOf = (item: ExportItem) => {
  const { available, used } = framesOf(item);
  return {
    OTIO_SCHEMA: "Clip.2",
    active_media_reference_key: "DEFAULT_MEDIA",
    effects: [],
    markers: [],
    media_references: {
      DEFAULT_MEDIA: {
        OTIO_SCHEMA: "ExternalReference.1",
        available_range: available,
        metadata: {},
        name: item.name,
        // Not a file:// address: Kdenlive reads that as the name of a file next to the timeline.
        target_url: item.path.split(path.sep).join("/"),
      },
    },
    metadata: {},
    name: item.name,
    source_range: used,
  };
};

/** Keeps the sound of the later clips in its place under an item that has none. */
const soundOf = (item: ExportItem) => {
  if (item.hasSound) {
    return clipOf(item);
  }
  const { length, rate } = framesOf(item);
  return { OTIO_SCHEMA: "Gap.1", metadata: {}, name: "", source_range: range(0, length, rate) };
};

const track = (kind: "Audio" | "Video", children: readonly object[]) => ({
  OTIO_SCHEMA: "Track.1",
  children,
  kind,
  metadata: {},
  name: kind,
});

/* eslint-enable @typescript-eslint/naming-convention */

/** An OpenTimelineIO file with the items one after another. */
export const toOtio = ({ items, name, note }: ExportReel): string =>
  JSON.stringify(
    {
      OTIO_SCHEMA: "Timeline.1",
      metadata: { shotjay: { note } },
      name,
      tracks: {
        OTIO_SCHEMA: "Stack.1",
        children: [track("Video", items.map(clipOf)), track("Audio", items.map(soundOf))],
        name: "tracks",
      },
    },
    null,
    2,
  );
