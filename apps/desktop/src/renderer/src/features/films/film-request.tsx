import { useState } from "react";
import { useAction } from "@/lib/commands";
import { Button } from "@packages/ui/components/button";
import { Label } from "@packages/ui/components/label";
import { Textarea } from "@packages/ui/components/textarea";
import type { Film } from "./film-types";

interface FilmRequestProps {
  id: Film["id"];
  isDisabled: boolean;
}

const FIELD_ID = "film-request";

/** Changes the film in words, instead of shot by shot. */
export const FilmRequest = ({ id, isDisabled }: FilmRequestProps) => {
  const [request, setRequest] = useState("");
  const run = useAction();
  const send = async (): Promise<void> => {
    if (await run("films.direct", { id, request })) {
      setRequest("");
    }
  };
  return (
    <form
      className="space-y-2"
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
    >
      <Label htmlFor={FIELD_ID}>What should be different?</Label>
      <div className="flex items-start gap-2">
        <Textarea
          dir="auto"
          id={FIELD_ID}
          onChange={({ target }) => {
            setRequest(target.value);
          }}
          placeholder="For example: a slower beginning, and no shots of the car"
          value={request}
        />
        <Button disabled={isDisabled || request.trim() === ""} type="submit" variant="outline">
          Change it
        </Button>
      </div>
    </form>
  );
};
