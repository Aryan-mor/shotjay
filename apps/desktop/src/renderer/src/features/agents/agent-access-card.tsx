import { useState } from "react";
import { showProblem } from "@/lib/commands";
import { Button } from "@packages/ui/components/button";
import { Label } from "@packages/ui/components/label";
import { Switch } from "@packages/ui/components/switch";
import type { AgentStatus } from "../../../../shared/agents";
import { AgentSetup } from "./agent-setup";

const SWITCH_ID = "agents-see-private";

export const AgentAccessCard = ({ savedStatus }: { savedStatus: AgentStatus }) => {
  const [status, setStatus] = useState(savedStatus);
  const [isBusy, setIsBusy] = useState(false);

  const change = async (action: () => Promise<AgentStatus>): Promise<void> => {
    setIsBusy(true);
    try {
      setStatus(await action());
    } catch (error) {
      showProblem(error);
    }
    setIsBusy(false);
  };

  return (
    <section className="max-w-[65ch] space-y-3">
      <h2 className="text-sm font-medium">Your own agent</h2>
      <p className="text-sm text-muted-foreground">
        An agent such as Claude Code can search this library, build reels and direct films through
        MCP. It can also change the reels and films you made, and download songs from YouTube for
        them. It cannot delete a reel or a film, add or remove folders, or name people.
      </p>
      <p className="text-sm text-muted-foreground">
        If your agent uses a model in the cloud, what it reads leaves this computer: pictures of
        your footage, the names of your files and folders, your reels and your films. The names of
        files, folders, reels and films, and your wish for a film, can hold the names of people.
      </p>
      <div className="flex items-center gap-2">
        <Switch
          checked={status.showsPrivate}
          disabled={isBusy}
          id={SWITCH_ID}
          onCheckedChange={(checked) => {
            void change(() => window.shotjay.agents.setShowsPrivate(checked));
          }}
        />
        <Label htmlFor={SWITCH_ID}>Also let agents read names of people and spoken words</Label>
      </div>
      {status.state === "unavailable" ? (
        <p className="text-sm text-destructive" role="alert">
          {status.problem}
        </p>
      ) : null}
      {status.state === "on" ? (
        <AgentSetup
          isBusy={isBusy}
          onRenew={() => change(window.shotjay.agents.renewKey)}
          onTurnOff={() => change(window.shotjay.agents.turnOff)}
        />
      ) : (
        <Button
          disabled={isBusy}
          onClick={() => {
            void change(window.shotjay.agents.turnOn);
          }}
          variant="outline"
        >
          {status.state === "off" ? "Turn on agent access" : "Try again"}
        </Button>
      )}
    </section>
  );
};
