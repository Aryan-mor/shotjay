import path from "node:path";
import { describe, expect, it } from "vitest";
import { timecodeFrames, toCsv, toOtio, type ExportItem } from "./export-formats";
import { safeFileName } from "./write-export";

const video: ExportItem = {
  best: null,
  duration: 10_000,
  end: 3000,
  frameRate: "30000/1001",
  hasSound: true,
  kind: "video",
  name: 'a "b".mp4',
  path: '/فیلم/a "b".mp4',
  start: 1000,
  timecode: "00:00:10:00",
};
const photo: ExportItem = {
  ...video,
  duration: null,
  end: 0,
  frameRate: null,
  hasSound: false,
  kind: "photo",
  start: 0,
  timecode: null,
};

describe("timecodeFrames", () => {
  it("counts with and without dropped frames", () => {
    expect(timecodeFrames("01:00:00:00", 25)).toBe(90_000);
    expect(timecodeFrames("00:10:00;00", 30_000 / 1001)).toBe(17_982);
    expect(timecodeFrames("00:01:00;02", 30_000 / 1001)).toBe(1800);
  });
});

describe("toCsv", () => {
  it("quotes every value and marks the text as UTF-8", () => {
    const text = toCsv({ items: [video], name: "r", note: "" });
    expect(text.startsWith("\uFEFForder,path,")).toBe(true);
    expect(text).toContain('"1","/فیلم/a ""b"".mp4","1","3","30000/1001","",""');
  });
});

/* eslint-disable @typescript-eslint/naming-convention -- these are the names OpenTimelineIO uses */
describe("toOtio", () => {
  it("names a file by its plain path, which Kdenlive can open", () => {
    const items = [{ ...video, path: path.join("/footage", "a b.mp4") }];
    expect(toOtio({ items, name: "r", note: "" })).toContain('"target_url": "/footage/a b.mp4"');
  });

  it("counts from the timecode and keeps the sound in place under a photo", () => {
    const timeline = JSON.parse(toOtio({ items: [video, photo], name: "r", note: "" })) as {
      tracks: { children: { children: Record<string, never>[] }[] };
    };
    const [pictures, sounds] = timeline.tracks.children;
    expect(pictures?.children).toHaveLength(2);
    // 10 s of timecode are 300 frames, and the item starts 1 s later.
    expect(pictures?.children[0]).toMatchObject({
      source_range: { duration: { value: 60 }, start_time: { value: 330 } },
    });
    expect(pictures?.children[1]).toMatchObject({ source_range: { duration: { value: 125 } } });
    expect(sounds?.children[1]).toMatchObject({ OTIO_SCHEMA: "Gap.1" });
  });
});

/* eslint-enable @typescript-eslint/naming-convention */

describe("safeFileName", () => {
  it("makes a name that Windows accepts", () => {
    expect(safeFileName("..\\..\\x")).toBe("-..-x");
    expect(safeFileName("عروسی: بخش ۱.")).toBe("عروسی- بخش ۱");
    expect(safeFileName("con.txt")).toBe("_con.txt");
    expect(safeFileName(" . ")).toBe("reel");
  });
});
