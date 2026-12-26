import type { MomentDetails } from "@/features/moments/use-moments";
import { useAction, type RunAction } from "@/lib/commands";

/** Runs a command that changes what the user said about a file, and then shows it. */
export const useMark = (
  fileId: MomentDetails["fileId"],
  onChange: (fileId: MomentDetails["fileId"]) => void,
): RunAction => {
  const run = useAction();
  return async (name, input) => {
    const isDone = await run(name, input);
    onChange(fileId);
    return isDone;
  };
};
