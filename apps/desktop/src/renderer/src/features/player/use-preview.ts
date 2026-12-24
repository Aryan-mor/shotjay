import { useEffect, useState } from "react";
import type { MomentId } from "@/features/moments/use-moments";
import { loadCommand } from "@/lib/commands";
import { previewUrl } from "../../../../shared/media-url";

interface Preview {
  id: MomentId;
  problem?: string;
  url?: string;
}

/** Someone who holds an arrow key passes many moments without wanting to see them. */
const PAUSE = 150;

/** Makes the preview of a moment. Empty until it is ready. */
export const usePreview = (id: MomentId | undefined): Omit<Preview, "id"> => {
  const [preview, setPreview] = useState<Preview>();

  useEffect(() => {
    if (!id) {
      return undefined;
    }
    let isCurrent = true;
    const show = (next: Omit<Preview, "id">): void => {
      if (isCurrent) {
        setPreview({ ...next, id });
      }
    };
    const load = async (): Promise<void> => {
      try {
        show({ url: previewUrl(await loadCommand("moments.preview", { id })) });
      } catch (error) {
        show({ problem: error instanceof Error ? error.message : String(error) });
      }
    };
    const timer = setTimeout(() => void load(), PAUSE);
    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [id]);

  return preview?.id === id ? { problem: preview?.problem, url: preview?.url } : {};
};
