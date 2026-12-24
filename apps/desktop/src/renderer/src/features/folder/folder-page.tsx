import { Link } from "@tanstack/react-router";
import { PageHeader } from "@/layout/page-header";
import { formatCount } from "@/lib/format";
import { LIBRARY } from "@/sections";
import type { CommandOutput } from "@packages/core/commands";
import { FILES_PER_PAGE } from "@packages/core/files/file-limits";
import { Button } from "@packages/ui/components/button";
import { Card, CardContent } from "@packages/ui/components/card";
import { FileTable } from "./file-table";
import type { FolderSearch } from "./folder-search";

interface FolderPageProps {
  list: CommandOutput<"files.list">;
  search: FolderSearch;
}

interface PageLinkProps {
  isPossible: boolean;
  search: FolderSearch;
  text: string;
}

const PageLink = ({ isPossible, search, text }: PageLinkProps) =>
  isPossible ? (
    <Button asChild size="sm" variant="outline">
      <Link search={search} to="/folder">
        {text}
      </Link>
    </Button>
  ) : (
    <Button disabled size="sm" variant="outline">
      {text}
    </Button>
  );

export const FolderPage = ({ list: { files, total }, search }: FolderPageProps) => {
  const pages = Math.max(Math.ceil(total / FILES_PER_PAGE), 1);
  const { page } = search;
  return (
    <>
      <PageHeader
        summary={formatCount(total, "file")}
        title={<bdi>{search.folder || "Main folder"}</bdi>}
      >
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <Link search={{ folder: search.folder, sourceId: search.sourceId }} to="/search">
              Show the moments
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link to={LIBRARY.path}>Back to the library</Link>
          </Button>
        </div>
      </PageHeader>
      <Card>
        <CardContent>
          <FileTable files={files} />
        </CardContent>
      </Card>
      {pages > 1 ? (
        <nav aria-label="Pages" className="mt-4 flex items-center justify-end gap-3 text-sm">
          <span className="text-muted-foreground">
            Page {page + 1} of {pages}
          </span>
          <PageLink isPossible={page > 0} search={{ ...search, page: page - 1 }} text="Previous" />
          <PageLink
            isPossible={page + 1 < pages}
            search={{ ...search, page: page + 1 }}
            text="Next"
          />
        </nav>
      ) : null}
    </>
  );
};
