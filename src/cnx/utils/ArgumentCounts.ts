/**
 * How many arguments a call passes and its callee takes, in words: what a
 * diagnostic about either says.
 */

import type IArgumentRange from "./types/IArgumentRange";

class ArgumentCounts {
  /** `0 arguments`, `1 argument` */
  static inWords(count: number): string {
    return count === 1 ? "1 argument" : `${count} arguments`;
  }

  /**
   * The counts the functions a call may reach take: `2 arguments`, `at least
   * 1 argument`, `1 to 3 arguments`, `1 argument or 3 arguments`
   */
  static taken(ranges: readonly IArgumentRange[]): string {
    return [...new Set(ranges.map(ArgumentCounts.rangeInWords))].join(" or ");
  }

  private static rangeInWords(range: IArgumentRange): string {
    const { least, most } = range;
    if (most === null) return `at least ${ArgumentCounts.inWords(least)}`;
    const words = ArgumentCounts.inWords(most);
    return least === most ? words : `${least} to ${words}`;
  }
}

export default ArgumentCounts;
