import { z } from "zod";

/** A failure the user can read. */
export interface Problem {
  ok: false;
  problem: string;
}

export const toProblem = (error: unknown): Problem => {
  if (error instanceof z.ZodError) {
    return { ok: false, problem: error.issues.map(({ message }) => message).join(". ") };
  }
  return { ok: false, problem: error instanceof Error ? error.message : String(error) };
};
