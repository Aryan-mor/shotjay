import { useEffect, useState } from "react";
import type { CommandInput, CommandOutput } from "@packages/core/commands";

type Samples = CommandOutput<"folders.samples">;

interface SampleState {
  problem: string;
  samples: Samples | undefined;
}

/** The pictures of one clip. While the next clip loads, the pictures of the last one stay. */
export const useSamples = ({
  clip,
  folder,
  sourceId,
}: CommandInput<"folders.samples">): SampleState & { isLoading: boolean } => {
  const [state, setState] = useState<SampleState>({ problem: "", samples: undefined });
  const [loadedClip, setLoadedClip] = useState(-1);

  useEffect(() => {
    let isWanted = true;
    void window.shotjay.run("folders.samples", { clip, folder, sourceId }).then((result) => {
      if (isWanted) {
        setState(
          result.ok
            ? { problem: "", samples: result.value }
            : { problem: result.problem, samples: undefined },
        );
        setLoadedClip(clip);
      }
    });
    return () => {
      isWanted = false;
    };
  }, [clip, folder, sourceId]);

  return { ...state, isLoading: loadedClip !== clip };
};
