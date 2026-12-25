import { ListPlus, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type { MomentId } from "@/features/moments/use-moments";
import { loadCommand, showProblem, useAction } from "@/lib/commands";
import type { CommandOutput } from "@packages/core/commands";
import { Button } from "@packages/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@packages/ui/components/dropdown-menu";

type Reels = CommandOutput<"reels.list">;
type ReelChoice = Pick<Reels[number], "id" | "name">;

export const AddToReel = ({ momentId }: { momentId: MomentId }) => {
  const [reels, setReels] = useState<Reels>([]);
  // Loads the page again, so that a player that is open on the Reels page shows the new item.
  const run = useAction();
  const add = async ({ id, name }: ReelChoice): Promise<void> => {
    if (await run("reels.add", { id, momentId })) {
      toast.success(`Added to ${name}`);
    }
  };
  const addToNew = async (): Promise<void> => {
    const name = `Reel ${reels.length + 1}`;
    await add({ id: await loadCommand("reels.create", { name }), name });
  };
  return (
    <DropdownMenu
      onOpenChange={(isOpen) => {
        if (isOpen) {
          loadCommand("reels.list", {}).then(setReels).catch(showProblem);
        }
      }}
    >
      <DropdownMenuTrigger asChild>
        <Button size="sm" variant="outline">
          <ListPlus />
          Add to reel
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        {reels.map((reel) => (
          <DropdownMenuItem
            key={reel.id}
            onSelect={() => {
              void add(reel);
            }}
          >
            <bdi>{reel.name}</bdi>
          </DropdownMenuItem>
        ))}
        {reels.length > 0 ? <DropdownMenuSeparator /> : null}
        <DropdownMenuItem
          onSelect={() => {
            addToNew().catch(showProblem);
          }}
        >
          <Plus />
          New reel
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
