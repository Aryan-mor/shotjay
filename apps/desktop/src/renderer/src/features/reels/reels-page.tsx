import { Link, useNavigate } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { PageHeader } from "@/layout/page-header";
import { loadCommand, showProblem } from "@/lib/commands";
import { formatCount, formatLength } from "@/lib/format";
import { REELS } from "@/sections";
import type { CommandOutput } from "@packages/core/commands";
import { Button } from "@packages/ui/components/button";
import { ReelActions } from "./reel-actions";
import { ReelForm } from "./reel-form";
import { ReelItems } from "./reel-items";

interface ReelsPageProps {
  /** The chosen one. */
  reel: CommandOutput<"reels.read"> | undefined;
  reels: CommandOutput<"reels.list">;
}

export const ReelsPage = ({ reel, reels }: ReelsPageProps) => {
  const navigate = useNavigate();
  const create = async (): Promise<void> => {
    const id = await loadCommand("reels.create", { name: `Reel ${reels.length + 1}` });
    await navigate({ search: { id }, to: REELS.path });
  };
  return (
    <>
      <PageHeader summary={REELS.summary} title={REELS.title}>
        <Button
          onClick={() => {
            create().catch(showProblem);
          }}
        >
          <Plus />
          New reel
        </Button>
      </PageHeader>
      {reels.length === 0 ? (
        <p className="text-muted-foreground">
          No reels yet. Open a moment on the Search page and choose "Add to reel".
        </p>
      ) : null}
      <nav aria-label="Reels" className="mb-6 flex flex-wrap gap-2">
        {reels.map(({ id, items, length, name }) => (
          <Button asChild key={id} variant={id === reel?.id ? "default" : "outline"}>
            <Link search={{ id }} to={REELS.path}>
              <bdi>{name}</bdi>
              <span className="text-xs opacity-70">
                {formatCount(items, "item")} · {formatLength(length)}
              </span>
            </Link>
          </Button>
        ))}
      </nav>
      {reel ? (
        // Another reel gets fresh fields and messages.
        <div className="max-w-4xl space-y-4" key={reel.id}>
          {/* Fresh fields when an agent renames the reel while it is open. */}
          <ReelForm key={`${reel.name}\n${reel.note}`} reel={reel} />
          <ReelActions reel={reel} />
          {reel.items.length === 0 ? (
            <p className="text-muted-foreground">
              This reel is empty. Open a moment and choose "Add to reel".
            </p>
          ) : null}
          <ReelItems reel={reel} />
        </div>
      ) : null}
    </>
  );
};
