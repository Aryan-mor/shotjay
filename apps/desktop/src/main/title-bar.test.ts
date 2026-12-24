import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { TITLE_BAR_HEIGHT, titleBarOverlay } from "./title-bar";

const MAIN_CSS = path.resolve(import.meta.dirname, "../renderer/src/main.css");

describe("titleBarOverlay", () => {
  it("uses different colors for the light and dark themes", () => {
    expect(titleBarOverlay(true).symbolColor).not.toBe(titleBarOverlay(false).symbolColor);
  });

  it("has the same height as the title bar in the UI", () => {
    expect(readFileSync(MAIN_CSS, "utf8")).toContain(`--titlebar-height: ${TITLE_BAR_HEIGHT}px;`);
  });
});
