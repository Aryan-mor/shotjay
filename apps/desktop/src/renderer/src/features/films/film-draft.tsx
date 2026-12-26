import { useRef } from "react";
import { useAction } from "@/lib/commands";
import type { FilmPlan } from "@packages/film/plan-schema";
import { Button } from "@packages/ui/components/button";
import { draftUrl } from "../../../../shared/media-url";
import { FilmFiles } from "./film-files";
import { FilmRequest } from "./film-request";
import { FilmShots } from "./film-shots";
import type { Film, PersonName } from "./film-types";

interface FilmDraftProps {
  film: Film;
  hasDirector: boolean;
  names: readonly PersonName[];
  plan: FilmPlan;
}

export const FilmDraft = ({ film, hasDirector, names, plan }: FilmDraftProps) => {
  const run = useAction();
  const player = useRef<HTMLVideoElement>(null);
  const { cost, draft, id, notes, state, version } = film;
  const isWorking = state === "working";
  const isOld = draft !== version;
  return (
    <section className="space-y-4">
      {draft === null ? null : (
        <video
          className="aspect-video w-full rounded-lg bg-black"
          controls
          ref={player}
          src={draftUrl(id, draft)}
        />
      )}
      {plan.story ? <p className="max-w-[65ch] text-muted-foreground">{plan.story}</p> : null}
      {notes.map((note) => (
        <p className="text-sm text-muted-foreground" key={note}>
          {note}
        </p>
      ))}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          disabled={isWorking}
          onClick={() => {
            void run("films.finish", { id });
          }}
        >
          Finish in full quality
        </Button>
        {isOld ? (
          <Button
            disabled={isWorking}
            onClick={() => {
              void run("films.draft", { id });
            }}
            variant="outline"
          >
            {draft === null ? "Make a draft" : "Make the draft again"}
          </Button>
        ) : null}
        <p className="text-sm text-muted-foreground">
          {draft === null ? "There is no draft of this plan yet." : null}
          {draft !== null && isOld ? "The plan changed since this draft." : null}
          {isOld ? null : "This is a small draft."}
          {cost > 0 ? ` The model cost $${cost.toFixed(2)} so far.` : null}
        </p>
      </div>
      <FilmFiles files={film.exports} />
      {hasDirector ? <FilmRequest id={id} isDisabled={isWorking} /> : null}
      <FilmShots
        film={film}
        isDisabled={isWorking}
        names={names}
        onShow={(seconds) => {
          if (player.current) {
            player.current.currentTime = seconds;
          }
        }}
        plan={plan}
      />
    </section>
  );
};
