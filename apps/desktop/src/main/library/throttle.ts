/** Runs at once, and then at most once in `pause` milliseconds. The last call is never lost. */
export const throttle = (run: () => void, pause: number): (() => void) => {
  let timer: NodeJS.Timeout | undefined;
  let isAsked = false;

  const start = (): void => {
    isAsked = false;
    run();
    timer = setTimeout(() => {
      timer = undefined;
      if (isAsked) {
        start();
      }
    }, pause);
  };

  return () => {
    if (timer) {
      isAsked = true;
      return;
    }
    start();
  };
};
