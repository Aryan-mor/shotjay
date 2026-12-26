import { expect, test } from "vitest";
import { readJsonAnswer } from "./json-answer";

test("finds the JSON in an answer", () => {
  expect(readJsonAnswer('Here it is:\n```json\n{"a": {"b": 1}}\n```\nEnjoy!')).toEqual({
    a: { b: 1 },
  });
  expect(readJsonAnswer("Sorry, no.")).toBeUndefined();
  expect(readJsonAnswer('{"a": ')).toBeUndefined();
});
