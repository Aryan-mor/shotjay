import { UNSET } from "@packages/db/marks/mark-values";
import {
  LABEL_GROUPS,
  LABELS,
  NO_LABEL,
  type LabelGroup,
  type LabelValue,
} from "@packages/db/moments/labels";
import { Button } from "@packages/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@packages/ui/components/dropdown-menu";
import { GROUP_TEXTS, LABEL_TEXTS } from "./label-texts";
import type { MarkedMomentProps } from "./marked-moment";
import { useMark } from "./use-mark";

interface LabelMenuProps extends MarkedMomentProps {
  group: LabelGroup;
}

const describeLabel = (label: LabelValue | undefined, isOwn: boolean): string => {
  if (label) {
    return LABEL_TEXTS[label];
  }
  return isOwn ? "None" : "–";
};

const LabelMenu = ({ group, moment, onChange }: LabelMenuProps) => {
  const { fileId, id, labels, labelSources } = moment;
  const mark = useMark(fileId, onChange);
  const label = labels[group];
  const isOwn = labelSources[group] === "user";
  const values: readonly LabelValue[] = LABELS[group];
  const choices = [...values, NO_LABEL, UNSET] as const;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          className={isOwn ? undefined : "font-normal text-muted-foreground"}
          size="sm"
          title={isOwn ? "You chose this" : undefined}
          variant="outline"
        >
          <bdi>{`${GROUP_TEXTS[group]}: ${describeLabel(label, isOwn)}`}</bdi>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuRadioGroup
          onValueChange={(chosen) => {
            const value = choices.find((choice) => choice === chosen);
            if (value) {
              void mark("moments.set-label", { group, id, value });
            }
          }}
          value={isOwn ? (label ?? NO_LABEL) : UNSET}
        >
          {values.map((value) => (
            <DropdownMenuRadioItem key={value} value={value}>
              {LABEL_TEXTS[value]}
            </DropdownMenuRadioItem>
          ))}
          <DropdownMenuRadioItem value={NO_LABEL}>None</DropdownMenuRadioItem>
          <DropdownMenuSeparator />
          <DropdownMenuRadioItem value={UNSET}>As Shotjay says</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

/** What the moment is. Labels that the user did not choose are lighter. */
export const LabelMenus = ({ moment, onChange }: MarkedMomentProps) => (
  <div className="flex flex-wrap gap-2">
    {LABEL_GROUPS.map((group) => (
      <LabelMenu group={group} key={group} moment={moment} onChange={onChange} />
    ))}
  </div>
);
