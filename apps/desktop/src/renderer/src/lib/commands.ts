import { useRouter } from "@tanstack/react-router";
import { toast } from "sonner";
import type { CommandInput, CommandName, CommandOutput } from "@packages/core/commands";

/** For the loader of a page. A problem shows the error page. */
export const loadCommand = async <Name extends CommandName>(
  name: Name,
  input: CommandInput<Name>,
): Promise<CommandOutput<Name>> => {
  const result = await window.shotjay.run(name, input);
  if (!result.ok) {
    throw new Error(result.problem);
  }
  return result.value;
};

/** For a command whose answer a button needs: `loadCommand(...).catch(showProblem)`. */
export const showProblem = (error: unknown): void => {
  toast.error(error instanceof Error ? error.message : String(error));
};

export type RunAction = <Name extends CommandName>(
  name: Name,
  input: CommandInput<Name>,
) => Promise<boolean>;

/** For buttons. Shows a problem as a message, loads the page again, and says whether it worked. */
export const useAction = (): RunAction => {
  const router = useRouter();
  return async (name, input) => {
    const result = await window.shotjay.run(name, input);
    if (!result.ok) {
      toast.error(result.problem);
    }
    await router.invalidate();
    return result.ok;
  };
};
