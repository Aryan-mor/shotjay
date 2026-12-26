import { useState } from "react";
import type { MomentDetails } from "@/features/moments/use-moments";
import { MomentPlayer } from "@/features/player/moment-player";
import { loadCommand, showProblem, useAction } from "@/lib/commands";
import type { CommandOutput } from "@packages/core/commands";
import { ReelItemRow, type ReelItem } from "./reel-item-row";

interface Playing {
  index: number;
  moment: MomentDetails;
}

/** The order with the item at `from` moved by `by` places. */
const moved = (items: readonly ReelItem[], from: number, by: number) => {
  const ids = items.map(({ id }) => id);
  ids.splice(from + by, 0, ...ids.splice(from, 1));
  return ids;
};

export const ReelItems = ({ reel: { id, items } }: { reel: CommandOutput<"reels.read"> }) => {
  const run = useAction();
  const [playing, setPlaying] = useState<Playing>();

  const play = async (index: number): Promise<void> => {
    const momentId = items[index]?.momentId;
    if (momentId) {
      const [moment] = await loadCommand("moments.read", { ids: [momentId] });
      setPlaying(moment && { index, moment });
    }
  };
  /** The user can have gone on in the meantime, so only the same moment is replaced. */
  const refresh = async (momentId: MomentDetails["id"]): Promise<void> => {
    const [moment] = await loadCommand("moments.read", { ids: [momentId] });
    setPlaying((now) => (moment && now?.moment.id === momentId ? { ...now, moment } : now));
  };
  const open = (index: number): void => {
    play(index).catch(showProblem);
  };
  const step = (by: number): (() => void) | undefined =>
    playing && items[playing.index + by]?.momentId
      ? () => {
          open(playing.index + by);
        }
      : undefined;
  const move = (from: number, by: number): (() => void) | undefined =>
    items[from + by]
      ? () => {
          void run("reels.reorder", { id, itemIds: moved(items, from, by) });
        }
      : undefined;

  return (
    <>
      <ol className="space-y-3">
        {items.map((item, index) => (
          <ReelItemRow
            item={item}
            key={item.id}
            onDown={move(index, 1)}
            onPlay={() => {
              open(index);
            }}
            onRemove={() => {
              void run("reels.remove-item", { itemId: item.id });
            }}
            onUp={move(index, -1)}
            order={index + 1}
          />
        ))}
      </ol>
      <MomentPlayer
        moment={playing?.moment}
        onChange={() => {
          if (playing) {
            refresh(playing.moment.id).catch(showProblem);
          }
        }}
        onClose={() => {
          setPlaying(undefined);
        }}
        onNext={step(1)}
        onPrevious={step(-1)}
        reasons={undefined}
        saidAt={playing && items[playing.index]?.start}
      />
    </>
  );
};
