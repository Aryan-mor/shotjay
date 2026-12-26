import { describe, expect, it } from "vitest";
import { isFarFromAll } from "./far-cameras";

const days = (first: string, last = first) => ({ first: new Date(first), last: new Date(last) });

describe("isFarFromAll", () => {
  it("points at a camera that is more than 30 days away from all others", () => {
    const others = [days("2024-05-01", "2024-05-03"), days("2024-05-02")];
    expect(isFarFromAll(days("2020-05-01"), others)).toBe(true);
    expect(isFarFromAll(days("2024-07-01"), others)).toBe(true);
    expect(isFarFromAll(days("2024-05-20"), others)).toBe(false);
  });

  it("says nothing when one other camera is near, or when there is nothing to compare", () => {
    expect(isFarFromAll(days("2024-05-01"), [days("2020-01-01"), days("2024-05-02")])).toBe(false);
    expect(isFarFromAll(days("2024-05-01"), [])).toBe(false);
    expect(isFarFromAll({ first: null, last: null }, [days("2024-05-02")])).toBe(false);
  });
});
