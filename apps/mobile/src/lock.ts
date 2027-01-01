/** Runs one task at a time, in the order they came. */
export type Lock = <Result>(task: () => Promise<Result>) => Promise<Result>;

export function createLock(): Lock {
  let last: Promise<unknown> = Promise.resolve();
  return (task) => {
    const run = last.then(task);
    // A task that fails doesn't hold up the next one.
    last = run.catch(() => undefined);
    return run;
  };
}
