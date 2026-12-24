import { useState } from "react";
import type { FolderSummary } from "@/features/library/source-summary";
import { formatNumber } from "@/lib/format";
import { COLOR_PROFILES } from "@packages/db/files/color-profile";
import { Button } from "@packages/ui/components/button";
import { ColorDialog } from "./color-dialog";
import { PROFILE_LABELS } from "./profile-labels";

interface FolderColorProps {
  folder: FolderSummary;
}

/** "Normal 172, S-Log3 104" */
const describeProfiles = ({ profiles }: FolderSummary): string =>
  COLOR_PROFILES.filter((profile) => profiles[profile] > 0)
    .map((profile) => `${PROFILE_LABELS[profile]} ${formatNumber(profiles[profile])}`)
    .join(", ");

export const FolderColor = ({ folder }: FolderColorProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const { clipsWithoutMark, clipsWithoutProfile } = folder;
  const profiles = describeProfiles(folder);
  return (
    <div className="flex items-center gap-3">
      {profiles ? <span>{profiles}</span> : null}
      {clipsWithoutMark > 0 ? (
        <Button
          onClick={() => {
            setIsOpen(true);
          }}
          size="sm"
          variant={clipsWithoutProfile > 0 ? "outline" : "ghost"}
        >
          {clipsWithoutProfile > 0 ? `Choose for ${formatNumber(clipsWithoutProfile)}` : "Change"}
        </Button>
      ) : null}
      {isOpen ? (
        <ColorDialog
          folder={folder}
          onClose={() => {
            setIsOpen(false);
          }}
        />
      ) : null}
    </div>
  );
};
