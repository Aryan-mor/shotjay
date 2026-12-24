import { Link } from "@tanstack/react-router";
import { INDEXING } from "@/sections";
import { Button } from "@packages/ui/components/button";
import { shortProgress, type IndexingStatus } from "./progress";

/** Shows the progress on every page. */
export const IndexingLink = ({ status }: { status: IndexingStatus }) => (
  <Button asChild size="sm" variant="outline">
    <Link to={INDEXING.path}>
      <INDEXING.icon />
      {INDEXING.title}
      <span className="tabular-nums empty:hidden">{shortProgress(status)}</span>
    </Link>
  </Button>
);
