import { useAction } from "@/lib/commands";
import type { CommandOutput } from "@packages/core/commands";
import { COLOR_PROFILES } from "@packages/db/files/color-profile";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@packages/ui/components/select";
import { PROFILE_LABELS } from "./profile-labels";

type FolderFile = CommandOutput<"files.list">["files"][number];

const AUTOMATIC = "automatic";

/** What counts when the user chooses nothing for this clip. */
const automaticLabel = ({ chosenProfile, detectedProfile, profile }: FolderFile): string => {
  const automatic = detectedProfile ?? (chosenProfile ? null : profile);
  if (automatic) {
    return `${PROFILE_LABELS[automatic]} (automatic)`;
  }
  return chosenProfile ? "Automatic" : "Not chosen";
};

export const ClipColor = ({ file }: { file: FolderFile }) => {
  const run = useAction();
  return (
    <Select
      onValueChange={(value) => {
        const profile = COLOR_PROFILES.find((option) => option === value) ?? null;
        void run("files.setColor", { id: file.id, profile });
      }}
      value={file.chosenProfile ?? AUTOMATIC}
    >
      <SelectTrigger aria-label={`Color of ${file.name}`} size="sm">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={AUTOMATIC}>{automaticLabel(file)}</SelectItem>
        {COLOR_PROFILES.map((profile) => (
          <SelectItem key={profile} value={profile}>
            {PROFILE_LABELS[profile]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};
