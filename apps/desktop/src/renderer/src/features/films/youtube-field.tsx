import { useState } from "react";
import { loadCommand, showProblem } from "@/lib/commands";
import { formatLength } from "@/lib/format";
import type { CommandOutput } from "@packages/core/commands";
import { Button } from "@packages/ui/components/button";
import { Input } from "@packages/ui/components/input";

interface YouTubeFieldProps {
  isBusy: boolean;
  onAdd: (link: string) => void;
}

const isLink = (text: string): boolean => text.trim().startsWith("https://");

/** Takes a link, or words to search for. */
export const YouTubeField = ({ isBusy, onAdd }: YouTubeFieldProps) => {
  const [text, setText] = useState("");
  const [found, setFound] = useState<CommandOutput<"songs.find">>([]);
  const [isSearching, setSearching] = useState(false);

  const search = async (): Promise<void> => {
    setSearching(true);
    try {
      setFound(await loadCommand("songs.find", { words: text }));
    } catch (error) {
      showProblem(error);
    }
    setSearching(false);
  };

  const label = isLink(text) ? "Add" : "Search";
  return (
    <div className="min-w-72 flex-1 space-y-2">
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (isLink(text)) {
            onAdd(text.trim());
          } else {
            void search();
          }
        }}
      >
        <Input
          aria-label="A YouTube link, or words to search for"
          dir="auto"
          onChange={({ target }) => {
            setText(target.value);
          }}
          placeholder="YouTube link, or the name of a song"
          value={text}
        />
        <Button
          disabled={isBusy || isSearching || text.trim() === ""}
          type="submit"
          variant="outline"
        >
          {isSearching ? "Searching…" : label}
        </Button>
      </form>
      {found.length > 0 ? (
        <ul className="space-y-1">
          {found.map(({ link, seconds, title }) => (
            <li className="flex items-center gap-3 text-sm" key={link}>
              <bdi className="min-w-0 flex-1 truncate">{title}</bdi>
              <span className="text-xs text-muted-foreground tabular-nums">
                {seconds === null ? "" : formatLength(seconds * 1000)}
              </span>
              <Button
                aria-label={`Use ${title}`}
                disabled={isBusy}
                onClick={() => {
                  onAdd(link);
                }}
                size="sm"
                type="button"
                variant="ghost"
              >
                Use
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
};
