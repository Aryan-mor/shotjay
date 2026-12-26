import { useNavigate } from "@tanstack/react-router";
import { Download, Film, Trash2 } from "lucide-react";
import { useState } from "react";
import { loadCommand, showProblem, useAction } from "@/lib/commands";
import { REELS } from "@/sections";
import type { CommandInput, CommandOutput } from "@packages/core/commands";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@packages/ui/components/alert-dialog";
import { Button } from "@packages/ui/components/button";

type Format = CommandInput<"reels.export">["format"];

const FORMATS: readonly { format: Format; label: string }[] = [
  { format: "otio", label: "Timeline (OTIO)" },
  { format: "csv", label: "Spreadsheet (CSV)" },
  { format: "json", label: "JSON" },
];

export const ReelActions = ({
  reel: { id, items, name },
}: {
  reel: CommandOutput<"reels.read">;
}) => {
  const run = useAction();
  const navigate = useNavigate();
  const [saved, setSaved] = useState("");
  const [isRendering, setRendering] = useState(false);

  const save = async (format: Format): Promise<void> => {
    setSaved(await loadCommand("reels.export", { format, id }));
  };

  const render = async (): Promise<void> => {
    setRendering(true);
    try {
      setSaved(await loadCommand("reels.render", { id }));
    } finally {
      setRendering(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          disabled={items.length === 0 || isRendering}
          onClick={() => {
            render().catch(showProblem);
          }}
          size="sm"
          variant="outline"
        >
          <Film />
          {isRendering ? "Making the video…" : "Video (MP4)"}
        </Button>
        {FORMATS.map(({ format, label }) => (
          <Button
            disabled={items.length === 0}
            key={format}
            onClick={() => {
              save(format).catch(showProblem);
            }}
            size="sm"
            variant="outline"
          >
            <Download />
            {label}
          </Button>
        ))}
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button className="ms-auto" size="sm" variant="ghost">
              <Trash2 />
              Delete reel
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete this reel?</AlertDialogTitle>
              <AlertDialogDescription>
                <bdi>{name}</bdi>
                <br />
                Your files and the exported lists and videos stay.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  void navigate({ search: {}, to: REELS.path }).then(() =>
                    run("reels.delete", { id }),
                  );
                }}
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
      {saved ? (
        <p className="text-sm text-muted-foreground" role="status">
          Saved as <bdi className="break-all text-foreground select-all">{saved}</bdi>
        </p>
      ) : null}
    </div>
  );
};
