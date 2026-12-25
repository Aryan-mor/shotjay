import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import type { MomentId } from "@/features/moments/use-moments";
import { loadCommand } from "@/lib/commands";
import { SEARCH } from "@/sections";
import type { CommandOutput } from "@packages/core/commands";
import { Button } from "@packages/ui/components/button";

/** Who is in the moment. A press on a name looks for that person. */
export const PeopleList = ({ momentId }: { momentId: MomentId }) => {
  const [people, setPeople] = useState<CommandOutput<"people.in-moment">>([]);
  useEffect(() => {
    loadCommand("people.in-moment", { momentId })
      .then(setPeople)
      .catch((error: unknown) => {
        toast.error(error instanceof Error ? error.message : String(error));
      });
  }, [momentId]);
  const named = people.filter(({ name }) => name !== "");
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm empty:hidden">
      {named.map(({ id, name }) => (
        <Button asChild key={id} size="sm" variant="secondary">
          <Link search={{ people: [id] }} to={SEARCH.path}>
            <bdi>{name}</bdi>
          </Link>
        </Button>
      ))}
    </div>
  );
};
