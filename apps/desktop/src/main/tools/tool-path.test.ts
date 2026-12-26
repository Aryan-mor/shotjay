import { describe, expect, it } from "vitest";
import { joinFolders, readRegistryPath } from "./tool-path";

describe("the path of the tools", () => {
  it("is read from the registry, with its variables", () => {
    const output = String.raw`
HKEY_CURRENT_USER\Environment
    Path    REG_EXPAND_SZ    %HOME_FOLDER%\bin;C:\Tools;%UNKNOWN%\x;
`;
    expect(readRegistryPath(output, { HOME_FOLDER: String.raw`C:\Users\me` })).toEqual([
      String.raw`C:\Users\me\bin`,
      String.raw`C:\Tools`,
      String.raw`%UNKNOWN%\x`,
    ]);
    expect(readRegistryPath("ERROR: not found", {})).toEqual([]);
  });

  it("keeps its order and gets each new folder once, at the end", () => {
    expect(joinFolders("/a:/b", ["/B", "/c", "/c"], ":")).toBe("/a:/b:/c");
  });
});
