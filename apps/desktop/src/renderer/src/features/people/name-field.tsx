import { useState } from "react";
import { Button } from "@packages/ui/components/button";
import { Input } from "@packages/ui/components/input";
import type { Person } from "./person-card";
import type { PeopleChanges } from "./use-people-changes";

interface NameFieldProps {
  onRename: PeopleChanges["rename"];
  person: Person;
}

export const NameField = ({ onRename, person: { id, name } }: NameFieldProps) => {
  const [typed, setTyped] = useState(name);
  return (
    <form
      className="flex gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        void onRename(id, typed);
      }}
    >
      <Input
        aria-label="Name"
        autoFocus={name === ""}
        dir="auto"
        onChange={({ target }) => {
          setTyped(target.value);
        }}
        placeholder="Name of this person"
        value={typed}
      />
      <Button disabled={typed.trim() === name} type="submit">
        Save
      </Button>
    </form>
  );
};
