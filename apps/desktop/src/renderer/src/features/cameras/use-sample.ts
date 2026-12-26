import { useEffect, useState } from "react";
import { loadCommand, showProblem } from "@/lib/commands";
import type { CommandInput, CommandOutput } from "@packages/core/commands";

/** One file of the camera. While the next one loads, the last one stays. */
export const useSample = ({ camera, index, sourceId }: CommandInput<"cameras.sample">) => {
  const [sample, setSample] = useState<CommandOutput<"cameras.sample">>();

  useEffect(() => {
    let isWanted = true;
    loadCommand("cameras.sample", { camera, index, sourceId })
      .then((found) => {
        if (isWanted) {
          setSample(found);
        }
      })
      .catch(showProblem);
    return () => {
      isWanted = false;
    };
  }, [camera, index, sourceId]);

  return sample;
};
