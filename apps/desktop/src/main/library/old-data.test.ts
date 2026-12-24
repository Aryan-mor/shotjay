import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { adoptOldData } from "./old-data";

let root: string;
let userData: string;
let oldData: string;

const write = (folder: string, name: string, text: string): void => {
  const file = path.join(folder, name);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
};

const read = (folder: string, name: string): string =>
  readFileSync(path.join(folder, name), "utf8");

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "shotjay-old-data-"));
  userData = path.join(root, "Shotjay");
  oldData = path.join(root, "Shotkeep");
  mkdirSync(userData);
});

afterEach(() => {
  rmSync(root, { force: true, recursive: true });
});

describe("adoptOldData", () => {
  it("moves the library, the models and the chosen folder", () => {
    write(oldData, "library/library.sqlite", "moments");
    write(oldData, "models/search/model.onnx", "weights");
    write(oldData, "library.json", "chosen");

    adoptOldData(userData);

    expect(read(userData, "library/library.sqlite")).toBe("moments");
    expect(read(userData, "models/search/model.onnx")).toBe("weights");
    expect(read(userData, "library.json")).toBe("chosen");
    expect(existsSync(path.join(oldData, "library.json"))).toBe(false);
  });

  it("keeps what the new folder already has", () => {
    write(oldData, "library.json", "old");
    write(userData, "library.json", "new");

    adoptOldData(userData);

    expect(read(userData, "library.json")).toBe("new");
    expect(read(oldData, "library.json")).toBe("old");
  });

  it("moves nothing while the old app runs", () => {
    write(oldData, "library.json", "chosen");
    write(oldData, "lockfile", "");

    expect(() => {
      adoptOldData(userData);
    }).toThrow("Close Shotkeep");
    expect(read(oldData, "library.json")).toBe("chosen");
  });

  it("does nothing when there was no old app", () => {
    adoptOldData(userData);

    expect(existsSync(oldData)).toBe(false);
  });
});
