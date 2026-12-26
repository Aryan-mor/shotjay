import { useRouter } from "@tanstack/react-router";
import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { loadCommand, showProblem } from "@/lib/commands";
import { Button } from "@packages/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@packages/ui/components/dropdown-menu";
import type { MarkedMomentProps } from "./marked-moment";
import { useMark } from "./use-mark";

/**
 * Hides the moment or its whole file, and shows it again. The button always stays the same one, so
 * that the player keeps the keyboard.
 */
export const HideMenu = ({ moment: { fileId, id, isHidden }, onChange }: MarkedMomentProps) => {
  const router = useRouter();
  const mark = useMark(fileId, onChange);
  const [hiddenFile, setHiddenFile] = useState<{ id: string; mark: number }>();

  const setFileHidden = async (isFileHidden: boolean): Promise<void> => {
    const input = { id, isHidden: isFileHidden, isWholeFile: true };
    const saved = await loadCommand("moments.set-hidden", input);
    setHiddenFile(isFileHidden ? { id: fileId, mark: saved } : undefined);
    onChange(fileId);
    await router.invalidate();
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="sm" variant="outline">
          {isHidden ? <EyeOff /> : <Eye />}
          {isHidden ? "Hidden" : "Hide"}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        {isHidden && hiddenFile?.id === fileId ? (
          // Unlike "Show the whole file", this leaves what was hidden before.
          <DropdownMenuItem
            onSelect={() => {
              setHiddenFile(undefined);
              void mark("marks.delete", { id: hiddenFile.mark });
            }}
          >
            Undo
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem
          onSelect={() => {
            void mark("moments.set-hidden", { id, isHidden: !isHidden });
          }}
        >
          {isHidden ? "Show this moment" : "Hide this moment"}
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => {
            setFileHidden(!isHidden).catch(showProblem);
          }}
        >
          {isHidden ? "Show the whole file" : "Hide the whole file"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
