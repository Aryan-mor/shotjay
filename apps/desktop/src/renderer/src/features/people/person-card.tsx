import { formatCount } from "@/lib/format";
import type { CommandOutput } from "@packages/core/commands";
import { faceUrl } from "../../../../shared/media-url";

export type Person = CommandOutput<"people.list">["people"][number];

interface PersonCardProps {
  isChosen: boolean;
  onOpen: () => void;
  /** Not given for a person who cannot be chosen together with others. */
  onToggle: (() => void) | undefined;
  person: Person;
}

/** A group of faces. A press opens it. Cards outside the window are not painted. */
export const PersonCard = ({ isChosen, onOpen, onToggle, person }: PersonCardProps) => (
  <div className="relative [contain-intrinsic-size:auto_11rem] [content-visibility:auto]">
    <button
      className="w-full rounded-lg p-2 text-center shadow-key outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:shadow-key-pressed data-chosen:ring-2 data-chosen:ring-primary"
      data-chosen={isChosen || undefined}
      onClick={onOpen}
      type="button"
    >
      <img
        alt=""
        className="mx-auto size-24 rounded-full object-cover"
        decoding="async"
        loading="lazy"
        src={faceUrl(person.coverFile, person.coverFace)}
      />
      <span className="mt-2 block truncate text-sm font-medium">
        <bdi>{person.name || "No name yet"}</bdi>
      </span>
      <span className="block text-xs text-muted-foreground">
        {formatCount(person.moments, "moment")}
      </span>
    </button>
    {onToggle ? (
      <input
        aria-label={`Choose this group of ${formatCount(person.faces, "face")}`}
        checked={isChosen}
        className="absolute inset-s-2 top-2 size-4 accent-primary"
        onChange={onToggle}
        type="checkbox"
      />
    ) : null}
  </div>
);
