import type ICompileSource from "../1-Discover/types/ICompileSource";
import type IFrameworkDefinition from "./types/IFrameworkDefinition";
import CompilationTokens from "./CompilationTokens";
import CompileLanguage from "./CompileLanguage";
import FrameworkCallScan from "./FrameworkCallScan";
import type IFrameworkCaller from "./types/IFrameworkCaller";
import type IFrameworkCalls from "./types/IFrameworkCalls";
import type IHeaderServices from "./types/IHeaderServices";
import type TFrameworkReading from "./types/TFrameworkReading";
import type TUnitReading from "./types/TUnitReading";

/** A name in a file's text, read whole */
const NAME = /[A-Za-z_$][\w$]*/g;

/** How many of the build's files are preprocessed at once */
const AT_ONCE = 8;

/**
 * What a file's reading gives, as the cache keys it: change it whenever
 * what is read of a file changes (`FrameworkCallScan`, `FrameworkBody`, the
 * flows), so a run does not take an older reading for a new one. The
 * readings before 3 may be of a compiler's output that was cut off
 * (`CompilerSilenceLimit`)
 */
const READING = 3;

/**
 * ADR-015: what the C and C++ files the build compiles call of the program's
 * functions. Each file is preprocessed as its own command preprocesses it and
 * read by `FrameworkCallScan`. A header it includes, or a macro, can name a
 * function its own text does not, so every file is read.
 *
 * A file that cannot be preprocessed as the build does says nothing about
 * what it uses, and it may use any of the program's functions, so the first
 * such file, in the compile database's order, stops the run (ADR-010,
 * E0975).
 */
class FrameworkCalls {
  static readonly NONE: IFrameworkCalls = {
    callers: [],
    unfollowed: [],
    defined: [],
  };

  /**
   * What `sources` call of a function named by one of `names`, the names
   * the program's functions are declared by. A name in C is the declared
   * name, or ends with it, so every name that does is read.
   */
  static async read(
    sources: readonly ICompileSource[],
    names: ReadonlySet<string>,
    services: IHeaderServices,
  ): Promise<TFrameworkReading> {
    if (names.size === 0 || sources.length === 0) {
      return { kind: "read", calls: FrameworkCalls.NONE, definitions: [] };
    }
    const reader = new FrameworkCalls(names, services);
    const reads = await FrameworkCalls.inTurn(sources, (source, stop) =>
      reader.readOne(source, stop),
    );
    const callers: IFrameworkCaller[] = [];
    // Each name's first file, in the database's order
    const unfollowed = new Map<string, string>();
    const definitions: IFrameworkDefinition[] = [];
    for (const [index, read] of reads.entries()) {
      const source = sources[index];
      if (read.kind === "unread") {
        return { kind: "unread", source, why: read.why };
      }
      callers.push(...read.calls.callers);
      for (const use of read.calls.unfollowed) {
        if (!unfollowed.has(use.name)) unfollowed.set(use.name, use.file);
      }
      for (const name of read.calls.defined) {
        definitions.push({ name, file: source.file, line: source.line });
      }
    }
    return {
      kind: "read",
      calls: {
        callers,
        unfollowed: [...unfollowed]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([name, file]) => ({ name, file })),
        defined: [...new Set(definitions.map((defined) => defined.name))].sort(
          (a, b) => a.localeCompare(b),
        ),
      },
      definitions,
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

  /**
   * `read` of each of `sources`, `AT_ONCE` at a time, in their order, up to
   * the first that cannot be read. Nothing asks for one behind it, so its
   * compiler is stopped, however long it would take; each before it is read
   * to its end, since it may be the first itself.
   */
  private static async inTurn(
    sources: readonly ICompileSource[],
    read: (source: ICompileSource, stop: AbortSignal) => Promise<TUnitReading>,
  ): Promise<TUnitReading[]> {
    const stops = sources.map(() => new AbortController());
    const readings: TUnitReading[] = [];
    let next = 0;
    let end = sources.length;
    const reading = async (): Promise<void> => {
      while (next < end) {
        const index = next++;
        const one = await read(sources[index], stops[index].signal);
        readings[index] = one;
        if (one.kind === "read" || index >= end) continue;
        end = index;
        for (const behind of stops.slice(index + 1)) behind.abort();
      }
    };
    const readers = Math.min(AT_ONCE, sources.length);
    await Promise.all(Array.from({ length: readers }, reading));
    return readings.slice(0, end + 1);
  }

  /** What `source` calls and uses, or why it cannot be read as the build reads it */
  private async readOne(
    source: ICompileSource,
    stop: AbortSignal,
  ): Promise<TUnitReading> {
    const text = source.text;
    const driver = source.driver;
    const args = source.args;
    const preprocessor = this.services.preprocessorFor({ driver, flags: [] });
    if (!preprocessor.isAvailable()) {
      return { kind: "unread", why: "its compiler is not available" };
    }
    return preprocessor.readUnit(
      {
        args,
        directory: source.directory,
        file: source.file,
        key: [...this.key, driver],
        stop,
      },
      (content) => this.scan(source, { text, driver }, content),
    );
  }

  /**
   * What `source` calls and uses, as `content`, its run's output, says;
   * `read` is its text and its compiler, both known. Why it says nothing,
   * when the run printed something other than the file preprocessed.
   */
  private scan(
    source: ICompileSource,
    read: { readonly text: string; readonly driver: string },
    content: string,
  ): IFrameworkCalls | string {
    // An assembler's file is not preprocessed: its text is what the build reads
    if (content === "") {
      return {
        callers: [],
        unfollowed: [...this.namesIn(read.text)].map((name) => ({
          name,
          file: source.file,
        })),
        defined: [],
      };
    }
    // What a run prints in place of the file is not what the build reads
    if (!CompilationTokens.isPreprocessed(content)) {
      return "what its compiler prints for it is not the file preprocessed";
    }
    if (!this.mention.test(content)) return FrameworkCalls.NONE;
    const inC = CompileLanguage.isC(source, read.driver);
    return FrameworkCallScan.of(
      CompilationTokens.of(content, source.file, inC),
      this.isCandidate,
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
