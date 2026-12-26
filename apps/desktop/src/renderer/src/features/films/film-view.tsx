import type { SourceSummary } from "@/features/library/source-summary";
import { useAction } from "@/lib/commands";
import { Button } from "@packages/ui/components/button";
import { FilmDraft } from "./film-draft";
import { FilmForm } from "./film-form";
import { FilmMenu } from "./film-menu";
import { FilmProgress } from "./film-progress";
import type { Film, PersonName, Song } from "./film-types";

interface FilmViewProps {
  film: Film;
  hasDirector: boolean;
  names: readonly PersonName[];
  songs: readonly Song[];
  sources: readonly SourceSummary[];
}

export const FilmView = ({ film, hasDirector, names, songs, sources }: FilmViewProps) => {
  const run = useAction();
  const { id, plan, problem, state } = film;
  const isWorking = state === "working";
  return (
    <div className="max-w-4xl space-y-6">
      <fieldset className="space-y-6" disabled={isWorking}>
        <FilmForm
          film={film}
          names={names}
          save={(change) => {
            void run("films.save", { id, ...change });
          }}
          songs={songs}
          sources={sources}
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button
            onClick={() => {
              void run("films.direct", { id });
            }}
            variant={plan ? "outline" : "default"}
          >
            {plan ? "Make a new version" : "Make the film"}
          </Button>
          <p className="max-w-[50ch] text-sm text-muted-foreground">
            {hasDirector
              ? "Your model plans the film. The rest happens on this computer."
              : "Without a model, Shotjay chooses good moments and cuts them to the beat. Choose a model in the settings for a film with a story."}
          </p>
          <FilmMenu film={film} />
        </div>
      </fieldset>
      {isWorking ? <FilmProgress film={film} /> : null}
      {problem && !isWorking ? (
        <p className="text-sm text-destructive" role="alert">
          {problem}
        </p>
      ) : null}
      {plan ? <FilmDraft film={film} hasDirector={hasDirector} names={names} plan={plan} /> : null}
    </div>
  );
};
