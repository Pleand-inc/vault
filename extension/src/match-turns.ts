export function oneAtATime<Ran extends { again: boolean }>(
  run: () => Promise<Ran>,
) {
  let running: Promise<Ran> | undefined;
  let isAsked = false;
  async function runUntilNoneIsAsked() {
    try {
      for (;;) {
        isAsked = false;
        const ran = await run();
        if (!ran.again && !isAsked) return ran;
      }
    } finally {
      running = undefined;
    }
  }
  return function start() {
    isAsked = true;
    running ??= runUntilNoneIsAsked();
    return running;
  };
}
