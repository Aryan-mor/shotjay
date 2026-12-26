import type { CommandOutput } from "@packages/core/commands";
import { faceUrl } from "../../../../shared/media-url";

export type Face = CommandOutput<"people.read">["faces"][number];
export type FaceId = Face["id"];

/** So many are shown at once. A person of a wedding has thousands. */
export const FACES_AT_ONCE = 120;

interface FaceGridProps {
  chosen: ReadonlySet<FaceId>;
  faces: readonly Face[];
  onToggle: (id: FaceId) => void;
}

export const FaceGrid = ({ chosen, faces, onToggle }: FaceGridProps) => (
  <ul className="grid grid-cols-[repeat(auto-fill,minmax(5rem,1fr))] gap-2">
    {faces.map(({ fileId, id }, index) => (
      <li key={id}>
        <button
          aria-label={`Face ${index + 1}`}
          aria-pressed={chosen.has(id)}
          className="block w-full overflow-hidden rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-pressed:ring-[3px] aria-pressed:ring-primary"
          onClick={() => {
            onToggle(id);
          }}
          type="button"
        >
          <img alt="" className="aspect-square w-full" loading="lazy" src={faceUrl(fileId, id)} />
        </button>
      </li>
    ))}
  </ul>
);
