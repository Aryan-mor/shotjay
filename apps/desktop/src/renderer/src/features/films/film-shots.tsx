import { useRouter } from "@tanstack/react-router";
import { Lock, LockOpen, Play, X } from "lucide-react";
import { toast } from "sonner";
import { loadCommand, showProblem } from "@/lib/commands";
import { formatLength } from "@/lib/format";
import type { CommandInput } from "@packages/core/commands";
import type { FilmPlan } from "@packages/film/plan-schema";
import { withNames } from "@packages/film/with-names";
import { Button } from "@packages/ui/components/button";
import type { Film, PersonName } from "./film-types";

type PlanShot = FilmPlan["acts"][number]["shots"][number];

interface FilmShotsProps {
  film: Film;
  isDisabled: boolean;
  names: readonly PersonName[];
  /** Goes to this second of the draft. */
  onShow: (seconds: number) => void;
  plan: FilmPlan;
}

interface ShotRowProps {
  isDisabled: boolean;
  onLock: () => void;
  onRemove: () => void;
  onShow: () => void;
  shot: PlanShot;
  start: number;
  /** The words in the picture, with real names. */
  words: string;
}

const ShotRow = ({ isDisabled, onLock, onRemove, onShow, shot, start, words }: ShotRowProps) => {
  const { id, isLocked, why } = shot;
  return (
    <li className="flex items-center gap-2 text-sm">
      <Button aria-label={`Play from shot ${id}`} onClick={onShow} size="icon" variant="ghost">
        <Play />
      </Button>
      <span className="w-12 text-muted-foreground tabular-nums">{formatLength(start * 1000)}</span>
      <span className="min-w-0 flex-1 truncate">
        {why === "" ? (shot.moment ?? "Words") : why}
        {words ? <bdi className="text-muted-foreground"> “{words}”</bdi> : null}
      </span>
      <Button
        aria-label={isLocked ? `Let a model change shot ${id}` : `Keep shot ${id} as it is`}
        aria-pressed={isLocked}
        disabled={isDisabled}
        onClick={onLock}
        size="icon"
        variant="ghost"
      >
        {isLocked ? <Lock /> : <LockOpen />}
      </Button>
      <Button
        aria-label={`Remove shot ${id}`}
        disabled={isDisabled}
        onClick={onRemove}
        size="icon"
        variant="ghost"
      >
        <X />
      </Button>
    </li>
  );
};

export const FilmShots = ({
  film: { id, planPeople, starts },
  isDisabled,
  names,
  onShow,
  plan,
}: FilmShotsProps) => {
  const byShort = Object.fromEntries(
    planPeople.map((person) => [person.short, names.find((one) => one.id === person.id)?.name]),
  );
  const router = useRouter();
  const edit = (change: Omit<CommandInput<"films.edit-shots">, "id">): void => {
    loadCommand("films.edit-shots", { id, ...change })
      .then(({ problems: [first] }) => {
        if (first) {
          toast.error(first.problem);
        }
        return router.invalidate();
      })
      .catch(showProblem);
  };
  return (
    <div className="space-y-4">
      {plan.acts.map(({ name, shots }) => (
        <section key={`${name} ${shots[0]?.id ?? ""}`}>
          <h2 className="mb-1 text-sm font-medium">{name}</h2>
          <ol>
            {shots.map((shot) => (
              <ShotRow
                isDisabled={isDisabled}
                key={shot.id}
                onLock={() => {
                  const change = { id: shot.id, isLocked: !shot.isLocked };
                  edit({ shots: [change] });
                }}
                onRemove={() => {
                  edit({ removed: [shot.id] });
                }}
                onShow={() => {
                  onShow(starts[shot.id] ?? 0);
                }}
                shot={shot}
                start={starts[shot.id] ?? 0}
                words={withNames(shot.text?.words ?? "", byShort)}
              />
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
};
