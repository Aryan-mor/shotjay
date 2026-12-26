import { useState } from "react";
import { showProblem } from "@/lib/commands";
import { Button } from "@packages/ui/components/button";
import type { AgentSetupKind } from "../../../../shared/agents";

interface AgentSetupProps {
  isBusy: boolean;
  onRenew: () => Promise<void>;
  onTurnOff: () => Promise<void>;
}

const NOTES = {
  claudeCode: "Copied. Paste it in a terminal and press Enter.",
  json: "Copied. Paste it in the MCP settings of your agent.",
  renewed: "The old key no longer works. Set up your agents again.",
} as const;

/** Copies what an agent needs to connect. The key itself is never shown. */
export const AgentSetup = ({ isBusy, onRenew, onTurnOff }: AgentSetupProps) => {
  const [note, setNote] = useState<keyof typeof NOTES>();

  const copy = async (kind: AgentSetupKind): Promise<void> => {
    await window.shotjay.agents.copySetup(kind);
    setNote(kind);
  };

  const button = (label: string, onClick: () => void, variant: "ghost" | "outline") => (
    <Button disabled={isBusy} onClick={onClick} variant={variant}>
      {label}
    </Button>
  );

  return (
    <div className="space-y-3">
      <p className="text-sm">On while Shotjay is open. Copy the setup to your agent:</p>
      <div className="flex flex-wrap gap-2">
        {button(
          "Copy for Claude Code",
          () => {
            copy("claudeCode").catch(showProblem);
          },
          "outline",
        )}
        {button(
          "Copy for other agents",
          () => {
            copy("json").catch(showProblem);
          },
          "outline",
        )}
        {button(
          "New key",
          () => {
            void onRenew().then(() => {
              setNote("renewed");
            });
          },
          "ghost",
        )}
        {button(
          "Turn off",
          () => {
            void onTurnOff();
          },
          "ghost",
        )}
      </div>
      <p className="text-sm" role="status">
        {note ? NOTES[note] : null}
      </p>
      <p className="text-sm text-muted-foreground">
        The copied text contains a key, so keep it private.
      </p>
    </div>
  );
};
