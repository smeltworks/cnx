/** What replaces a macro where a use names it, as far as its `#define` says */
interface IMacroReplacement {
  /** The text; null where it is whatever each use passes, as for `...` */
  readonly text: string | null;
  /** `#define SAME(x) x`: nothing of its own, so that `SAME()` is nothing */
  readonly isOnlyItsArguments: boolean;
}

export default IMacroReplacement;
