import { FolderPlus } from "lucide-react";
import type { Camera } from "@/features/cameras/camera";
import { StartCard } from "@/features/indexing/start-card";
import { PageHeader } from "@/layout/page-header";
import { useAction } from "@/lib/commands";
import { LIBRARY } from "@/sections";
import { Button } from "@packages/ui/components/button";
import { SourceCard } from "./source-card";
import type { SourceSummary } from "./source-summary";

interface LibraryPageProps {
  cameras: readonly Camera[];
  sources: readonly SourceSummary[];
}

export const LibraryPage = ({ cameras, sources }: LibraryPageProps) => {
  const run = useAction();

  const addFolder = async (): Promise<void> => {
    const path = await window.shotjay.library.chooseFootage();
    if (path !== undefined) {
      await run("sources.add", { path });
    }
  };

  return (
    <>
      <PageHeader summary={LIBRARY.summary} title={LIBRARY.title}>
        <Button
          onClick={() => {
            void addFolder();
          }}
        >
          <FolderPlus />
          Add folder
        </Button>
      </PageHeader>
      {sources.length === 0 ? (
        <p className="text-muted-foreground">
          Nothing here yet. Add the folder that holds your videos and photos.
        </p>
      ) : (
        <div className="space-y-6">
          {sources.map((source) => (
            <div className="space-y-3" key={source.id}>
              <StartCard source={source} />
              <SourceCard
                cameras={cameras.filter(({ sourceId }) => sourceId === source.id)}
                source={source}
              />
            </div>
          ))}
        </div>
      )}
    </>
  );
};
