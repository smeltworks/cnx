import type ICompileSource from "../1-Discover/types/ICompileSource";
import CompilationTokens from "./CompilationTokens";
import CompileFlags from "./CompileFlags";
import CompileLanguage from "./CompileLanguage";
import FrameworkCallScan from "./FrameworkCallScan";
import type IFrameworkCaller from "./types/IFrameworkCaller";
import type IFrameworkCalls from "./types/IFrameworkCalls";
import type IHeaderServices from "./types/IHeaderServices";

/** A name in a file's text, read whole */
const NAME = /[A-Za-z_$][\w$]*/g;

/** How many of the build's files are preprocessed at once */
const AT_ONCE = 8;

/**
 * What a file's reading gives, as the cache keys it: change it whenever
 * what is read of a file changes (`FrameworkCallScan`, `FrameworkBody`, the
 * flows), so a run does not take an older reading for a new one
 */
const READING = 1;

/**
 * ADR-015: what the C and C++ files the build compiles call of the program's
 * functions. Each file is preprocessed as its own command preprocesses it and
 * read by `FrameworkCallScan`. A header it includes, or a macro, can name a
 * function its own text does not, so every file is read.
 *
 * A file that cannot be read, or preprocessed as the build does, says
 * nothing about what it uses, and it may use any of the program's functions, so then the
 * build says nothing at all: `NONE`.
 */
class FrameworkCalls {
  static readonly NONE: IFrameworkCalls = { callers: [], unfollowed: [] };

  /**
   * What `sources` call of a function named by one of `names`, the names
   * the program's functions are declared by. A name in C is the declared
   * name, or ends with it, so every name that does is read.
   */
  static async read(
    sources: readonly ICompileSource[],
    names: ReadonlySet<string>,
    services: IHeaderServices,
  ): Promise<IFrameworkCalls> {
    if (names.size === 0 || sources.length === 0) return FrameworkCalls.NONE;
    const reader = new FrameworkCalls(names, services);
    const reads = await FrameworkCalls.inTurn(sources, (source) =>
      reader.readOne(source),
    );
    const callers: IFrameworkCaller[] = [];
    const unfollowed = new Set<string>();
    for (const read of reads) {
      if (read === null) return FrameworkCalls.NONE;
      callers.push(...read.callers);
      for (const name of read.unfollowed) unfollowed.add(name);
    }
    return {
      callers,
      unfollowed: [...unfollowed].sort((a, b) => a.localeCompare(b)),
    };
  }

  private readonly isCandidate: (name: string) => boolean;

  /** The names, as a file's reading depends on them: part of its key */
  private readonly key: readonly unknown[];

  /** A name in preprocessed text that may be a candidate: one that ends with one of the names */
  private readonly mention: RegExp;

  private constructor(
    names: ReadonlySet<string>,
    private readonly services: IHeaderServices,
  ) {
    this.isCandidate = FrameworkCalls.endsWithOneOf(names);
    this.key = [READING, [...names].sort((a, b) => a.localeCompare(b))];
    this.mention = new RegExp(String.raw`(?:${[...names].join("|")})(?![\w$])`);
  }

  /** `read` of each of `items`, `AT_ONCE` at a time, in their order */
  private static async inTurn<T, R>(
    items: readonly T[],
    read: (item: T) => Promise<R>,
  ): Promise<R[]> {
    const results: R[] = [];
    let next = 0;
    const reading = async (): Promise<void> => {
      while (next < items.length) {
        const index = next++;
        results[index] = await read(items[index]);
      }
    };
    const readers = Math.min(AT_ONCE, items.length);
    await Promise.all(Array.from({ length: readers }, reading));
    return results;
  }

  /** What `source` calls and uses, or null when it cannot be read as the build reads it */
  private async readOne(
    source: ICompileSource,
  ): Promise<IFrameworkCalls | null> {
    const text = source.text;
    const driver = source.driver;
    if (text === null || driver === null) return null;
    const args = CompileFlags.preprocessing(source);
    if (args === null) return null;
    const preprocessor = this.services.preprocessorFor({ driver, flags: [] });
    if (!preprocessor.isAvailable()) return null;
    return preprocessor.readUnit(
      {
        args,
        directory: source.directory,
        file: source.file,
        key: [...this.key, driver],
      },
      (content) => this.scan(source, { text, driver }, content),
    );
  }

  /**
   * What `source` calls and uses, as `content`, its run's output, says;
   * `read` is its text and its compiler, both known
   */
  private scan(
    source: ICompileSource,
    read: { readonly text: string; readonly driver: string },
    content: string,
  ): IFrameworkCalls | null {
    // An assembler's file is not preprocessed: its text is what the build reads
    if (content === "") {
      return { callers: [], unfollowed: [...this.namesIn(read.text)] };
    }
    // What a run prints in place of the file is not what the build reads
    if (!CompilationTokens.isPreprocessed(content)) return null;
    if (!this.mention.test(content)) return FrameworkCalls.NONE;
    return FrameworkCallScan.of(
      CompilationTokens.of(content, source.file),
      this.isCandidate,
      CompileLanguage.isC(source, read.driver),
    );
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

  private namesIn(text: string): Set<string> {
    const named = new Set<string>();
    for (const match of text.matchAll(NAME)) {
      if (this.isCandidate(match[0])) named.add(match[0]);
    }
    return named;
  }
}

export default FrameworkCalls;
