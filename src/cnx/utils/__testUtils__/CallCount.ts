/**
 * How often some functions are called while something runs. A test of work
 * that once grew faster than its input bounds this count in place of a time:
 * it is the same on every machine and under any load, and it shows the growth
 * at a small size (#2813). It keeps nothing of a call, where a spy keeps its
 * arguments and its result: work that grows again makes a million calls, which
 * cost a spy 1 s and 206 MB, and this 0.07 s and no memory.
 */
class CallCount {
  /**
   * What `run` returns, and how many calls it makes of the functions `names`
   * names, `owner`'s own: of those `counts` accepts by the object each is
   * called on, and by what it gives
   */
  static during<Result, Owner extends object>(
    run: () => Result,
    owner: Owner,
    names: readonly (keyof Owner)[],
    counts: (on: Owner, given: unknown) => boolean = () => true,
  ): { result: Result; calls: number } {
    let calls = 0;
    const kept = names.map((name) => [name, owner[name]] as const);
    for (const [name, original] of kept) {
      const called = original as (...args: unknown[]) => unknown;
      owner[name] = function (this: Owner, ...args: unknown[]) {
        const given = called.apply(this, args);
        if (counts(this, given)) calls++;
        return given;
      } as Owner[keyof Owner];
    }
    // The loop above calls what it has put in place, where that is a list's iterator
    calls = 0;
    try {
      const result = run();
      return { result, calls };
    } finally {
      for (const [name, original] of kept) owner[name] = original;
    }
  }
}

export default CallCount;
