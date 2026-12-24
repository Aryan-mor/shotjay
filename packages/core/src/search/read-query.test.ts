import { describe, expect, it } from "vitest";
import { readQuery } from "./read-query";
import { uniformText, wordsOf } from "./uniform-text";

describe("uniformText", () => {
  it("makes the ways to type Persian equal", () => {
    expect(uniformText("\u0643\u064A\u0643 مي\u200Cخورد")).toBe("کیک می خورد");
    expect(uniformText("مُحَمّد")).toBe("محمد");
  });

  it("splits names of files and folders into words", () => {
    expect(wordsOf("Drone/2024_C0012.MP4")).toEqual(["drone", "2024", "c0012", "mp4"]);
    expect(wordsOf("آرام")).toEqual(wordsOf("ارام"));
  });
});

describe("readQuery", () => {
  it.each([
    ["a happy boy", ["joyful"], "a boy"],
    ["رقص شاد", ["joyful"], "رقص"],
    ["رقص پر\u200Cانرژی مهمان‌ها", ["energetic"], "رقص مهمان ها"],
    ["بچه‌هایی که می‌خندند", ["joyful"], "بچه هایی که"],
    ["a calm, romantic walk", ["calm", "romantic"], "a walk"],
    ["hands on a steering wheel", [], "hands on a steering wheel"],
  ])("finds the mood in %s", (typed, moods, sentence) => {
    expect(readQuery(typed, true)).toMatchObject({ moods, sentence });
  });

  it("looks only for the mood when nothing else is said", () => {
    expect(readQuery("a happy moment", true)).toMatchObject({ moods: ["joyful"], sentence: "" });
    expect(readQuery("لحظه‌های شاد", true)).toMatchObject({ moods: ["joyful"], sentence: "" });
  });

  it("takes every word as it is when the user does not want a mood", () => {
    expect(readQuery("a happy boy", false)).toMatchObject({ moods: [], sentence: "a happy boy" });
  });

  it("knows the language", () => {
    expect(readQuery("کوه", true).language).toBe("fa");
    expect(readQuery("mountain", true).language).toBe("en");
    expect(readQuery("پرچم", true).language).toBe("fa");
    expect(readQuery("الاغ", true).language).toBe("fa");
    expect(readQuery("کوه البرز", true).language).toBe("fa");
    expect(readQuery("гора", true).language).toBe("other");
    expect(readQuery("山", true).language).toBe("other");
  });

  it("gives Arabic to the model as it was typed", () => {
    const query = readQuery("سيارة في المدينة", true);
    expect(query).toMatchObject({ language: "other", sentence: "سيارة في المدينة" });
  });
});
