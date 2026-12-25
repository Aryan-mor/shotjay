import { Suspense, use, useState } from "react";
import { loadCommand } from "@/lib/commands";
import { formatCount } from "@/lib/format";
import type { CommandOutput } from "@packages/core/commands";
import { Skeleton } from "@packages/ui/components/skeleton";
import { faceUrl } from "../../../../shared/media-url";
import type { Person } from "./person-card";

type Faces = CommandOutput<"people.read">["faces"];

/** Enough to see who it is, taken from all over the group. */
const SHOWN = 6;

const loadPicture = (url: string): Promise<void> => {
  const image = new Image();
  image.src = url;
  return image.decode();
};

/** Ready when the pictures are too, so that they do not appear one by one. */
const readFaces = async (id: Person["id"]): Promise<Faces> => {
  try {
    const { faces } = await loadCommand("people.read", { id });
    const step = Math.max(1, Math.floor(faces.length / SHOWN));
    const shown = faces.filter((_, index) => index % step === 0).slice(0, SHOWN);
    await Promise.allSettled(shown.map((face) => loadPicture(faceUrl(face.fileId, face.id))));
    return shown;
  } catch {
    // Gone in the meantime. The next answer brings another question.
    return [];
  }
};

const Grid = ({ children }: { children: React.ReactNode }) => (
  <div className="grid w-60 grid-cols-3 gap-1">{children}</div>
);

const Pictures = ({ faces }: { faces: Promise<Faces> }) => (
  <Grid>
    {use(faces).map(({ fileId, id }) => (
      <img alt="" className="aspect-square w-full rounded" key={id} src={faceUrl(fileId, id)} />
    ))}
  </Grid>
);

const PicturesSkeleton = ({ count }: { count: number }) => (
  <Grid>
    {Array.from({ length: count }, (_, index) => (
      <Skeleton className="aspect-square w-full rounded" key={index} />
    ))}
  </Grid>
);

export const SamePersonSide = ({ person }: { person: Person }) => {
  // Above the Suspense boundary, so that the promise is kept while the pictures load.
  const [faces] = useState(() => readFaces(person.id));
  return (
    <figure className="space-y-1">
      <Suspense fallback={<PicturesSkeleton count={Math.min(person.faces, SHOWN)} />}>
        <Pictures faces={faces} />
      </Suspense>
      <figcaption className="text-xs text-muted-foreground">
        <bdi>{person.name || "No name yet"}</bdi> · {formatCount(person.faces, "face")}
      </figcaption>
    </figure>
  );
};
