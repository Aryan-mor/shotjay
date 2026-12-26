import { describe, expect, it } from "vitest";
import { outputRate } from "./output-rate";

const shot = (frameRate: null | string, length: number) => ({ end: length, frameRate, start: 0 });

describe("outputRate", () => {
  it("takes the rate of the most time, divided by a whole number", () => {
    expect(outputRate([shot("100/1", 3000), shot("30000/1001", 2000)])).toBe("100/4");
    expect(outputRate([shot("60000/1001", 3000), shot("25/1", 2000)])).toBe("60000/2002");
    expect(outputRate([shot(null, 3000), shot("0/0", 3000)])).toBe("25/1");
  });

  it("counts the same rate together, however it was divided", () => {
    const slow = ["25/1", "50/1", "100/1"].map((rate) => shot(rate, 2000));
    expect(outputRate([...slow, shot("30000/1001", 3000)])).toBe("25/1");
  });
});
