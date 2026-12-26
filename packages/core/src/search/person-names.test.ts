import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { personIdSchema } from "@packages/db/faces/face-schema";
import { takeNames } from "./person-names";

const person = (name: string) => ({ id: personIdSchema.parse(randomUUID()), name });

describe("takeNames", () => {
  const ali = person("Ali");
  const aliReza = person("Ali Reza");
  const sara = person("سارا");

  it("takes the names out of a text", () => {
    const taken = takeNames("ali reza dancing with سارا", [ali, aliReza, sara]);
    expect(taken.rest).toBe("dancing with");
    expect(taken.people.map(({ name }) => name)).toEqual(["Ali Reza", "سارا"]);
  });

  it("leaves a text without names as it is", () => {
    expect(takeNames("a calm lake", [ali])).toEqual({ people: [], rest: "a calm lake" });
  });
});
