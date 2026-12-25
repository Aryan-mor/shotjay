import { formatCount } from "@/lib/format";
import type { Person } from "./person-card";

interface JoinFieldProps {
  onJoin: (into: Person["id"]) => void;
  others: readonly Person[];
}

/** Chooses the person that this is. */
export const JoinField = ({ onJoin, others }: JoinFieldProps) => (
  <select
    aria-label="Join with"
    className="h-8 rounded-md border border-input bg-background px-2 text-sm"
    onChange={({ target }) => {
      const into = others.find(({ id }) => id === target.value);
      if (into) {
        onJoin(into.id);
      }
    }}
    value=""
  >
    <option value="">Same person as…</option>
    {others.map(({ faces, id, name }) => (
      <option key={id} value={id}>
        {name || `No name, ${formatCount(faces, "face")}`}
      </option>
    ))}
  </select>
);
