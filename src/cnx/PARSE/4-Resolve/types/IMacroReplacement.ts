/** What replaces a macro where a use names it, as far as its `#define` says */
interface IMacroReplacement {
  readonly text: string;
  /** `#define SAME(x) x` and not `#define SAME x`: a use passes arguments */
  readonly isFunctionLike: boolean;
  /** `#define LOG(...)`: it takes as many arguments as a use passes */
  readonly isVariadic: boolean;
  /** `#define SAME(x) x`: nothing of its own, so that `SAME()` is nothing */
  readonly isOnlyItsArguments: boolean;
}

export default IMacroReplacement;
