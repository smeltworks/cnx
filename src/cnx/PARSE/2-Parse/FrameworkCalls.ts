import type ICompileSource from "../1-Discover/types/ICompileSource";
import CompilationTokens from "./CompilationTokens";
import CompileFlags from "./CompileFlags";
import FrameworkCallScan from "./FrameworkCallScan";
import type IFrameworkCaller from "./types/IFrameworkCaller";
import type IFrameworkCalls from "./types/IFrameworkCalls";
import type IHeaderServices from "./types/IHeaderServices";

/** A name in a file's text, read whole */
const NAME = /[A-Za-z_$][\w$]*/g;

/**
 * ADR-015: what the C and C++ files the build compiles call of the program's
 * functions. A file is read only when its text names one: each such file is
 * preprocessed with its own command and read by `FrameworkCallScan`, and
 * every name in a file that cannot be is unfollowed.
 */
class FrameworkCalls {
  static readonly NONE: IFrameworkCalls = { callers: [], unfollowed: [] };

  /**
   * What `sources` call of a function named by one of `names`, the names
   * the program's functions are declared by. A name in C is the
   * declared name, or ends with it, so every name in a file that does is read.
   */
  static async read(
    sources: readonly ICompileSource[],
    names: ReadonlySet<string>,
    services: IHeaderServices,
  ): Promise<IFrameworkCalls> {
    if (names.size === 0) return FrameworkCalls.NONE;
    const isCandidate = FrameworkCalls.endsWithOneOf(names);
    const callers: IFrameworkCaller[] = [];
    const unfollowed = new Set<string>();
    for (const source of sources) {
      const named = FrameworkCalls.namesIn(source.text, isCandidate);
      if (named.size === 0) continue;
      const content = await FrameworkCalls.preprocessed(source, services);
      const read =
        content === null
          ? { callers: [], unfollowed: [...named] }
          : FrameworkCallScan.of(
              CompilationTokens.of(content, source.file),
              isCandidate,
            );
      callers.push(...read.callers);
      for (const name of read.unfollowed) unfollowed.add(name);
    }
    return {
      callers,
      unfollowed: [...unfollowed].sort((a, b) => a.localeCompare(b)),
    };
  }

  /** True for a name that is one of `names`, or ends with one */
  private static endsWithOneOf(
    names: ReadonlySet<string>,
  ): (name: string) => boolean {
    const lengths = [...new Set([...names].map((name) => name.length))];
    return (name) =>
      lengths.some(
        (length) => length <= name.length && names.has(name.slice(-length)),
      );
  }

  private static namesIn(
    text: string,
    isCandidate: (name: string) => boolean,
  ): Set<string> {
    const named = new Set<string>();
    for (const match of text.matchAll(NAME)) {
      if (isCandidate(match[0])) named.add(match[0]);
    }
    return named;
  }

  /** `source` as its own command preprocesses it, or null when it cannot be */
  private static async preprocessed(
    source: ICompileSource,
    services: IHeaderServices,
  ): Promise<string | null> {
    const preprocessor = services.preprocessorFor({
      driver: source.arguments[0],
      flags: CompileFlags.preprocessing(source),
    });
    if (!preprocessor.isAvailable()) return null;
    const result = await preprocessor.preprocess(source.file);
    return result.success ? result.content : null;
  }
}

export default FrameworkCalls;
