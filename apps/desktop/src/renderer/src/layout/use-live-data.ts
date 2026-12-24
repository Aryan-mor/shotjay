import { useRouter } from "@tanstack/react-router";
import { useEffect } from "react";

/** Loads the open page again when saved data changed without it. */
export const useLiveData = (): void => {
  const router = useRouter();
  useEffect(
    () =>
      window.shotjay.onDataChanged(() => {
        void router.invalidate();
      }),
    [router],
  );
};
