import { afterEach, expect, it } from "vitest";
import { createPerson, savePerson } from "@packages/db/faces/query";
import { createTestLibrary, type TestLibrary } from "../test-library";
import { hideNames } from "./hide-names";

let library: TestLibrary;

afterEach(async () => {
  await library.dispose();
});

it("puts short names in place of names, but only of whole ones", async () => {
  library = await createTestLibrary();
  const { db } = library.context();
  const add = (name: string) => {
    const id = createPerson(db);
    savePerson(db, id, { name });
    return id;
  };
  const people = [{ short: "P1", value: add("Ann") }];
  add("Ann Lee");
  add("بهار");
  expect(hideNames({ db }, { people }, "ANN and Anna, then Ann Lee, بهار.")).toBe(
    "P1 and Anna, then somebody, somebody.",
  );
});
