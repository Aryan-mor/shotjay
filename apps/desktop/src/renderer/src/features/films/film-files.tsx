import { FolderOpen } from "lucide-react";
import { showProblem } from "@/lib/commands";
import { Button } from "@packages/ui/components/button";

const nameOf = (file: string): string => file.split(/[/\\]/).at(-1) ?? file;

/** The finished videos, the newest first. */
export const FilmFiles = ({ files }: { files: readonly string[] }) =>
  files.length === 0 ? null : (
    <div className="space-y-1">
      <h2 className="text-sm font-medium">Finished videos</h2>
      <ul>
        {files.toReversed().map((file) => (
          <li className="flex items-center gap-2" key={file}>
            <bdi className="min-w-0 truncate text-sm">{nameOf(file)}</bdi>
            <Button
              onClick={() => {
                window.shotjay.library.showExport(file).catch(showProblem);
              }}
              size="sm"
              variant="ghost"
            >
              <FolderOpen />
              Show
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
