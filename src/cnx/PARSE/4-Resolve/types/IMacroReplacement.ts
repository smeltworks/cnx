/** What replaces a macro where a use names it, as far as its `#define` says */
interface IMacroReplacement {
  readonly text: string;
  /**
   * `#define SAME(x) x`: the name its text has for each argument, a variadic
   * macro's last standing for the rest. Null for `#define SAME x`
   */
  readonly parameters: readonly string[] | null;
  /** `#define LOG(...)`: it takes as many arguments as a use passes */
  readonly isVariadic: boolean;
  /** `#define SAME(x) x`: nothing of its own, so that `SAME()` is nothing */
  readonly isOnlyItsArguments: boolean;
}

export default IMacroReplacement;
