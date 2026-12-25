import { useState } from "react";
import { useAction } from "@/lib/commands";
import type { CommandOutput } from "@packages/core/commands";
import { Button } from "@packages/ui/components/button";
import { Input } from "@packages/ui/components/input";
import { Textarea } from "@packages/ui/components/textarea";

export const ReelForm = ({ reel }: { reel: CommandOutput<"reels.read"> }) => {
  const [name, setName] = useState(reel.name);
  const [note, setNote] = useState(reel.note);
  const run = useAction();
  const isChanged = name.trim() !== reel.name || note.trim() !== reel.note;
  return (
    <form
      className="space-y-2"
      onSubmit={(event) => {
        event.preventDefault();
        void run("reels.save", { id: reel.id, name, note });
      }}
    >
      <div className="flex gap-2">
        <Input
          aria-label="Name of the reel"
          dir="auto"
          onChange={({ target }) => {
            setName(target.value);
          }}
          value={name}
        />
        <Button disabled={!isChanged || name.trim() === ""} type="submit">
          Save
        </Button>
      </div>
      <Textarea
        aria-label="Note"
        dir="auto"
        onChange={({ target }) => {
          setNote(target.value);
        }}
        placeholder="Note"
        value={note}
      />
    </form>
  );
};
