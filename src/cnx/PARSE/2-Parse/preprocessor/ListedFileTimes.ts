/**
 * The mtime each file had when a run of one preprocessor listed it, and how
 * many of that preprocessor's runs had begun by then. A file that a run lists
 * with the mtime it had before the run began did not change while the run
 * read it.
 *
 * The runs of one preprocessor overlap (`HeaderSources.settle` reads the
 * headers at once). What a run that began later saw says nothing of what an
 * earlier one read: a file saved between the two reads has, once both are
 * over, the mtime the later one saw.
 */
class ListedFileTimes {
  /** How many runs have begun */
  private begun = 0;
  /** By path: the mtime, and how many runs had begun when it was first seen */
  private readonly seen = new Map<
    string,
    readonly [mtimeMs: number, begun: number]
  >();

  /** A run begins. Its number is what `unchangedSince` is asked with. */
  begin(): number {
    this.begun += 1;
    return this.begun;
  }

  /**
   * Each of `files` has this mtime now. One seen with it before stays as old
   * as it was: it has not changed since.
   */
  remember(files: readonly (readonly [string, number])[]): void {
    for (const [path, mtimeMs] of files) {
      if (this.seen.get(path)?.[0] !== mtimeMs) {
        this.seen.set(path, [mtimeMs, this.begun]);
      }
    }
  }

  /**
   * True when each of `files` was seen, before run `run` began, with the mtime
   * it has now. What each has now is remembered either way.
   */
  unchangedSince(
    files: readonly (readonly [string, number])[],
    run: number,
  ): boolean {
    const unchanged = files.every(([path, mtimeMs]) => {
      const seen = this.seen.get(path);
      return seen !== undefined && seen[0] === mtimeMs && seen[1] < run;
    });
    this.remember(files);
    return unchanged;
  }
}

export default ListedFileTimes;
