/**
 * C/C++ Preprocessor
 * Runs the system preprocessor on C/C++ files before parsing
 */

import { execFile } from "node:child_process";
import {
  dirname,
  extname,
  isAbsolute,
  join,
  relative,
  resolve,
  sep,
} from "node:path";
import IToolchain from "./types/IToolchain";
import IPreprocessResult from "./types/IPreprocessResult";
import ISourceMapping from "./types/ISourceMapping";
import IPreprocessOptions from "./types/IPreprocessOptions";
import ToolchainDetector from "./ToolchainDetector";
import ExecFailure from "../../../utils/ExecFailure";
import type IPreprocessCacheEntry from "./types/IPreprocessCacheEntry";
import type IStandIn from "./types/IStandIn";
import IFileSystem from "../../../types/IFileSystem";
import LineMarkers from "./LineMarkers";
import PreprocessCache from "./PreprocessCache";
import type IHeaderPreprocessor from "./types/IHeaderPreprocessor";
import type ICompilerCandidate from "../../../types/ICompilerCandidate";
import type IIncludeListing from "./types/IIncludeListing";
import type IStandInWriter from "./types/IStandInWriter";
import CaughtError from "../../../utils/CaughtError";
import MissingHeaderStandIns from "./MissingHeaderStandIns";
import SearchList from "./SearchList";
import type IUnitCacheEntry from "./types/IUnitCacheEntry";
import type IUnitRun from "./types/IUnitRun";
import type IFrameworkCalls from "../types/IFrameworkCalls";
import type TUnitReading from "../types/TUnitReading";
import UnitFailure from "./UnitFailure";

/** What one run of the compiler printed, and why it failed, if it did */
type IPreprocessOutcome = Omit<IPreprocessCacheEntry, "deps" | "absent">;

/** The `-MT` target the dependency list is printed for */
const DEPS_TARGET = "cnx";

/**
 * How many times a run's missing includes are listed again with stand-ins:
 * an empty file can turn a `__has_include` true and reach another one
 */
const STAND_IN_ROUNDS = 8;

/**
 * The language cpp gives a file of each extension, which a string on standard
 * input has to be told with `-x` (gcc's table, "Options Controlling the Kind
 * of Output").
 */
const LANGUAGE_OF_EXTENSION: Readonly<Record<string, string>> = {
  ".c": "c",
  ".h": "c-header",
  ".cc": "c++",
  ".cp": "c++",
  ".cxx": "c++",
  ".cpp": "c++",
  ".CPP": "c++",
  ".c++": "c++",
  ".C": "c++",
  ".hh": "c++-header",
  ".H": "c++-header",
  ".hp": "c++-header",
  ".hxx": "c++-header",
  ".hpp": "c++-header",
  ".HPP": "c++-header",
  ".h++": "c++-header",
  ".tcc": "c++-header",
};

/**
 * What `missingIncludes` writes for an include the compiler does not find. A
 * reserved identifier (C11 7.1.3), so no -D the run passes can be a macro
 * that rewrites it.
 */
const NOT_FOUND_MARK = "__INCLUDE_NOT_FOUND_";

/**
 * What a run reads: its input arguments, and the string on stdin if any.
 * `listed` is the input a listing reads: a file named absolute, so that every
 * file the compiler finds is listed absolute and a relative name is one it
 * found nowhere, whatever directory this process runs in.
 */
/** The most output a header's run may print */
const HEADER_BUFFER = 50 * 1024 * 1024;

/** A run whose standard error is read: its banners in English */
const ENGLISH: NodeJS.ProcessEnv = { ...process.env, LC_ALL: "C" };

interface IRunInput {
  readonly input: string[];
  readonly listed: string[];
  readonly text: IStringInput | null;
}

/** A string the preprocessor reads on standard input, and where it runs */
interface IStringInput {
  readonly filename: string;
  readonly content: string;
}

/**
 * Handles preprocessing of C/C++ files
 */
class Preprocessor implements IHeaderPreprocessor {
  /** The input argument that names standard input */
  private static readonly STDIN = "-";

  /**
   * gcc's flag to list a header found in a system directory, which every
   * directory searched for an empty file is (`-idirafter`), as the path it
   * opened, `..` and all, rather than the file's own shortest path
   */
  private static readonly KEEP_OPENED_PATHS = "-fno-canonical-system-headers";

  /** Each compiler's flags for `KEEP_OPENED_PATHS`, by its preprocessor */
  private readonly openedPathFlags = new Map<
    string,
    Promise<readonly string[]>
  >();

  private readonly toolchain: IToolchain | null;

  private readonly defaultIncludePaths: string[] = [];

  private readonly fs: IFileSystem;

  /** Where cpp reads a string from: a directory that holds no header */
  private readonly headerFreeDirectory: string;

  /** Where each run is kept, so a warm run starts none (#1844) */
  private readonly cache: PreprocessCache<IPreprocessCacheEntry> | null;
  /** ADR-015: what each file the build compiles calls, so a warm run starts none */
  private readonly unitCache: PreprocessCache<IUnitCacheEntry> | null;
  private readonly writer: IStandInWriter;

  /** Each compiler a bare name was found as, when none was chosen */
  private readonly found: readonly ICompilerCandidate[];

  /**
   * #1713: the host constructs one for the compiler 1.2 chose for the run's
   * target; `toolchain` is null when that compiler is not installed.
   */
  constructor(
    fs: IFileSystem,
    toolchain: IToolchain | null,
    settings: {
      readonly headerFreeDirectory: string;
      readonly cache: PreprocessCache<IPreprocessCacheEntry> | null;
      readonly unitCache?: PreprocessCache<IUnitCacheEntry> | null;
      /** How an include a header makes that is found nowhere is read empty */
      readonly writer: IStandInWriter;
      /** Each compiler the bare name was found as, when none was chosen */
      readonly found?: readonly ICompilerCandidate[];
    },
  ) {
    this.fs = fs;
    this.toolchain = toolchain;
    this.headerFreeDirectory = settings.headerFreeDirectory;
    this.cache = settings.cache;
    this.unitCache = settings.unitCache ?? null;
    this.writer = settings.writer;
    this.found = settings.found ?? [];

    if (this.toolchain) {
      this.defaultIncludePaths = ToolchainDetector.getDefaultIncludePaths(
        this.toolchain,
      );
    }
  }

  /**
   * Check if a toolchain is available
   */
  isAvailable(): boolean {
    return this.toolchain !== null;
  }

  compilerPath(): string | null {
    return this.toolchain?.cc ?? null;
  }

  compilersFound(): readonly ICompilerCandidate[] {
    return this.found;
  }

  /**
   * Preprocess a C/C++ file
   */
  async preprocess(
    filePath: string,
    options: IPreprocessOptions = {},
  ): Promise<IPreprocessResult> {
    const { asIncluded, ...rest } = options;
    // A `"` cannot be spelled in a quoted include
    if (!asIncluded || filePath.includes('"')) {
      return this.run(filePath, rest, null);
    }
    const result = await this.preprocessString(
      `#include "${resolve(filePath)}"\n`,
      `cnx-include${extname(filePath)}`,
      // The file's own directory stays on the path, as for a main file
      {
        ...rest,
        includePaths: [...(rest.includePaths ?? []), dirname(filePath)],
      },
    );
    result.originalFile = filePath;
    return result;
  }

  /**
   * ADR-015: what `read` makes of a file the build compiles, preprocessed as
   * the build's own command runs it: `unit.args`, the command's own, from
   * `unit.directory`, its own. Nothing of the run's is added -- no include
   * directory, no stand-in for a header found nowhere -- since what the build
   * compiles is what is read. Null when that run fails, when `read` makes
   * nothing of it, or when there is no compiler to run.
   *
   * What `read` makes of it is kept, valid while each file the run read keeps
   * its mtime and no file is added ahead of one of them, so a warm run starts
   * none. The run asks for its search list (`-v`), which changes only what it
   * prints on standard error, to say where a file added would be found first.
   */
  async readUnit(
    unit: IUnitRun,
    read: (content: string) => IFrameworkCalls | string,
  ): Promise<TUnitReading> {
    if (this.toolchain === null) {
      return { kind: "unread", why: "its compiler is not available" };
    }
    const key = PreprocessCache.keyOf([
      ...this.identity(this.toolchain),
      unit.args,
      unit.directory,
      unit.file,
      unit.key,
    ]);
    const kept = this.unitCache?.lookup(key) ?? null;
    if (kept !== null) return { kind: "read", calls: kept.calls };
    let run: { stdout: string; stderr: string };
    try {
      run = await Preprocessor.spawn(
        this.toolchain.cpp,
        [...unit.args, "-E", "-v"],
        {
          content: null,
          cwd: unit.directory,
          env: ENGLISH,
          timeout: UnitFailure.TIMEOUT_MILLISECONDS,
        },
        UnitFailure.BUFFER,
      );
    } catch (error) {
      return { kind: "unread", why: UnitFailure.why(error) };
    }
    const calls = read(run.stdout);
    if (typeof calls === "string") return { kind: "unread", why: calls };
    const entry = this.unitEntry(unit, run, calls);
    if (entry !== null) this.unitCache?.record(key, entry);
    return { kind: "read", calls };
  }

  /** What the cache keeps of `unit`'s `run`; null when a file it read cannot be stat'd */
  private unitEntry(
    unit: IUnitRun,
    run: { readonly stdout: string; readonly stderr: string },
    calls: IFrameworkCalls,
  ): IUnitCacheEntry | null {
    const reads = LineMarkers.readsOf(run.stdout, unit.directory);
    const deps = this.modifiedTimes([
      ...new Set([resolve(unit.directory, unit.file), ...reads.files]),
    ]);
    if (deps === null) return null;
    const list = SearchList.of(run.stderr);
    const search = [...list.quoted, ...list.angled].map((directory) =>
      resolve(unit.directory, directory),
    );
    return {
      calls,
      deps,
      absent: this.shadowing(reads.files, search, reads.includerOf),
    };
  }

  /** What tells one compiler's runs from another's, for a cache key */
  private identity(toolchain: IToolchain): readonly unknown[] {
    return [
      toolchain.name,
      toolchain.cpp,
      toolchain.version ?? null,
      toolchain.target ?? null,
    ];
  }

  /**
   * Preprocess content from a string, on standard input (#1991: 1.1 creates no
   * file, scratch included). On stdin cpp searches its working directory first
   * for a quoted `#include` (#1653, measured on gcc), so it runs from a
   * directory that holds no header, which keeps the resolution the string had
   * from a temporary file alone in its directory.
   */
  async preprocessString(
    content: string,
    filename: string,
    options: IPreprocessOptions = {},
  ): Promise<IPreprocessResult> {
    const result = await this.run(filename, options, { filename, content });
    result.originalFile = filename;
    return result;
  }

  /**
   * Which of `specs` (`<name>` or `"name"`, as written) the compiler finds
   * nowhere on its include search path, or null when it cannot be asked.
   *
   * Asked with `__has_include`, which GCC has had since 5. Asked as C, and
   * what C does not find is asked again as C++, whose standard headers only
   * a C++ compile searches; a C++ question that cannot be asked leaves C's
   * answer. Never cached: the compiler lists no file it did not open, so a
   * cached "not found" would outlive the header being added.
   */
  async missingIncludes(
    specs: readonly string[],
    options: IPreprocessOptions = {},
  ): Promise<readonly string[] | null> {
    const inC = await this.notFound(specs, "cnx-has-include.h", options);
    if (inC === null || inC.length === 0) return inC;
    return (await this.notFound(inC, "cnx-has-include.hpp", options)) ?? inC;
  }

  private async notFound(
    specs: readonly string[],
    filename: string,
    options: IPreprocessOptions,
  ): Promise<readonly string[] | null> {
    const content = specs
      .map(
        (spec, index) =>
          `#if !__has_include(${spec})\n${NOT_FOUND_MARK}${index}\n#endif\n`,
      )
      .join("");
    const result = await this.run(
      filename,
      options,
      { filename, content },
      false,
    );
    if (!result.success) return null;
    const missing = new Set(
      [
        ...result.content.matchAll(
          new RegExp(`^${NOT_FOUND_MARK}(\\d+)$`, "gm"),
        ),
      ].map((match) => Number(match[1])),
    );
    return specs.filter((_, index) => missing.has(index));
  }

  /**
   * One preprocessor run, from `options.cache` when no file it read has
   * changed (#1844), unless `cached` is false. For a string, `filePath` is its
   * `filename`, and the key names it with its text.
   */
  private async run(
    filePath: string,
    options: IPreprocessOptions,
    text: IStringInput | null,
    cached = true,
  ): Promise<IPreprocessResult> {
    const toolchain = options.toolchain ?? this.toolchain;
    if (!toolchain) {
      return {
        content: "",
        sourceMappings: [],
        success: false,
        error:
          "No C/C++ toolchain available. Install gcc, clang, or arm-none-eabi-gcc.",
        originalFile: filePath,
      };
    }
    const extension = text === null ? null : extname(text.filename);
    const language =
      extension === null ? null : LANGUAGE_OF_EXTENSION[extension];
    if (language === undefined) {
      return {
        content: "",
        sourceMappings: [],
        success: false,
        error: `Preprocessor failed for ${filePath}: no C or C++ language has the extension ${extension}`,
        originalFile: filePath,
        toolchain: toolchain.name,
      };
    }
    const input =
      language === null ? [filePath] : ["-x", language, Preprocessor.STDIN];
    const run: IRunInput = {
      input,
      listed: language === null ? [resolve(filePath)] : input,
      text,
    };
    const args = this.argsFor(
      text === null ? dirname(filePath) : null,
      options,
    );
    const cache = cached ? this.cache : null;
    let outcome: IPreprocessOutcome;
    if (cache) {
      const key = PreprocessCache.keyOf([
        ...this.identity(toolchain),
        [...args, ...input],
        text?.content ?? null,
      ]);
      outcome =
        cache.lookup(key) ??
        (await this.runRecorded(toolchain, filePath, options, key, cache, run));
    } else {
      outcome = await this.exec(toolchain, [...args, ...input], filePath, text);
      if (outcome.error !== null) {
        outcome = await this.recovered(toolchain, filePath, options, run);
      }
    }
    return this.resultOf(outcome, filePath, options, toolchain);
  }

  /**
   * Ask the compiler which files a run reads (`-M`) and stat them at once,
   * then run, and record the outcome under `key` with every one of them: a
   * file saved after the stat is newer than its entry, so the next run misses.
   * An include found nowhere is read as an empty file (`ignoringMissing`), and
   * where adding it would be found is recorded as absent. A run with one that
   * cannot be is not recorded: where it would be found is not known.
   */
  private async runRecorded(
    toolchain: IToolchain,
    filePath: string,
    options: IPreprocessOptions,
    key: string,
    cache: PreprocessCache<IPreprocessCacheEntry>,
    run: IRunInput,
  ): Promise<IPreprocessOutcome> {
    const own = run.text === null ? dirname(filePath) : null;
    const first = await this.listing(toolchain, filePath, options, run);
    const ignored =
      first.missing.length === 0
        ? null
        : await this.ignoringMissing(toolchain, filePath, options, run, first);
    const listed = ignored?.listing ?? first;
    // An `#error` fails the run after the list is printed (measured on gcc)
    const deps = this.modifiedTimes(listed.read);
    const outcome =
      ignored?.outcome ??
      this.reported(
        await this.exec(
          toolchain,
          [...this.argsFor(own, options), ...run.input],
          filePath,
          run.text,
        ),
        first,
      );
    const known = first.missing.length === 0 || ignored !== null;
    if (known && listed.read.length > 0 && deps !== null) {
      const search = this.searchPath(own, options);
      cache.record(key, {
        ...outcome,
        deps,
        absent: [
          ...this.shadowing(
            listed.read,
            search,
            LineMarkers.readsOf(outcome.stdout, this.cwdFor(run.text) ?? ".")
              .includerOf,
          ),
          ...this.wouldBeFound(ignored?.names ?? [], listed.read, search),
        ],
      });
    }
    return outcome;
  }

  /**
   * A run that failed, again with each include found nowhere read as an
   * empty file, when that is what failed it; else as it failed
   */
  private async recovered(
    toolchain: IToolchain,
    filePath: string,
    options: IPreprocessOptions,
    run: IRunInput,
  ): Promise<IPreprocessOutcome> {
    const first = await this.listing(toolchain, filePath, options, run);
    const own = run.text === null ? dirname(filePath) : null;
    const failed = (): Promise<IPreprocessOutcome> =>
      this.exec(
        toolchain,
        [...this.argsFor(own, options), ...run.input],
        filePath,
        run.text,
      );
    if (first.missing.length === 0) {
      return this.reported(await failed(), first);
    }
    const ignored = await this.ignoringMissing(
      toolchain,
      filePath,
      options,
      run,
      first,
    );
    return ignored?.outcome ?? (await failed());
  }

  /**
   * Owner decision 1 (`MissingHeaderStandIns`): the run with each include
   * `first` found nowhere read as an empty file, listed again until no
   * include is missing; null when one cannot be read so. The directory of
   * empty files is removed once the run is over.
   */
  private async ignoringMissing(
    toolchain: IToolchain,
    filePath: string,
    options: IPreprocessOptions,
    run: IRunInput,
    first: IIncludeListing,
  ): Promise<{
    readonly outcome: IPreprocessOutcome;
    readonly listing: IIncludeListing;
    readonly names: readonly string[];
  } | null> {
    const ownText = run.text?.content ?? null;
    if (!MissingHeaderStandIns.canStandIn(first.missing, ownText)) return null;
    const made = this.writer.temporaryDirectory(MissingHeaderStandIns.PREFIX);
    const names: string[] = [];
    try {
      let missing = first.missing;
      for (let round = 0; round < STAND_IN_ROUNDS; round++) {
        names.push(...missing);
        const placed = MissingHeaderStandIns.placed(made, round, names);
        if (!this.wroteEmpty(placed)) return null;
        const standIns = placed.map((standIn) => standIn.searched);
        const listing = await this.listing(
          toolchain,
          filePath,
          options,
          run,
          placed,
        );
        if (listing.missing.length === 0) {
          const own = run.text === null ? dirname(filePath) : null;
          const outcome = await this.exec(
            toolchain,
            [...this.argsFor(own, options, standIns), ...run.input],
            filePath,
            run.text,
          );
          return { outcome, listing, names };
        }
        if (!MissingHeaderStandIns.canStandIn(listing.missing, ownText)) {
          return null;
        }
        missing = listing.missing;
      }
      return null;
    } finally {
      this.writer.deleteDirectory(made);
    }
  }

  /**
   * The empty file each of `placed` is read as; false when one has a path
   * too long for this system, which the compiler then cannot read either
   */
  private wroteEmpty(placed: readonly IStandIn[]): boolean {
    try {
      for (const standIn of placed) {
        for (const directory of standIn.directories) {
          this.writer.directory(directory);
        }
        this.writer.file(standIn.file, "");
      }
      return true;
    } catch (error) {
      if (CaughtError.systemCodeOf(error) === "ENAMETOOLONG") return false;
      throw error;
    }
  }

  /**
   * `-M -MG`: the files a run reads, and the includes it finds nowhere, which
   * `-MG` lists as their directives spell them where `-M` stops at the first.
   * Every directory the run searches is absolute, and so is a file it reads
   * (`IRunInput.listed`), so every file it found is listed absolute but one a
   * string's quoted include finds in the directory cpp runs in (`openedAs`).
   */
  private async listing(
    toolchain: IToolchain,
    filePath: string,
    options: IPreprocessOptions,
    run: IRunInput,
    placed: readonly IStandIn[] = [],
  ): Promise<IIncludeListing> {
    const own = run.text === null ? dirname(filePath) : null;
    const standIns = placed.map((standIn) => standIn.searched);
    // A name climbing out of its root must be listed as found through it
    const keepOpened =
      placed.length === 0 ? [] : await this.keepOpenedPaths(toolchain);
    const outcome = await this.exec(
      toolchain,
      [
        ...this.argsFor(own, { ...options, dumpMacros: false }, standIns),
        ...keepOpened,
        "-M",
        "-MG",
        "-MT",
        DEPS_TARGET,
        ...run.listed,
      ],
      filePath,
      run.text,
    );
    const cwd = this.cwdFor(run.text);
    const read: string[] = [];
    const missing: string[] = [];
    for (const name of Preprocessor.listedOf(outcome.stdout)) {
      const path = this.openedAs(name, cwd);
      const through =
        path === null ? null : MissingHeaderStandIns.throughRoot(placed, path);
      if (path === null) {
        missing.push(name);
      } else if (through === null) {
        // Spelled as the search path is, whatever spelling the listing kept
        read.push(resolve(path));
      } else if (!through.empty) {
        missing.push(through.name);
      }
    }
    return { outcome, read, missing };
  }

  /**
   * The flags that make `toolchain` list a header found through a directory
   * searched for an empty file as the path it opened. gcc shortens it, which
   * would hide a name climbing out of its root to a real file
   * (`MissingHeaderStandIns.throughRoot`). A compiler that rejects the flag
   * (clang) lists the path as it opened it already.
   */
  private keepOpenedPaths(toolchain: IToolchain): Promise<readonly string[]> {
    let flags = this.openedPathFlags.get(toolchain.cpp);
    if (flags === undefined) {
      flags = this.exec(
        toolchain,
        [Preprocessor.KEEP_OPENED_PATHS, "-E", "-x", "c", Preprocessor.STDIN],
        toolchain.cpp,
        { filename: "probe.c", content: "" },
      ).then((probe) =>
        probe.error === null ? [Preprocessor.KEEP_OPENED_PATHS] : [],
      );
      this.openedPathFlags.set(toolchain.cpp, flags);
    }
    return flags;
  }

  /**
   * The file a listed name is, or null for an include found nowhere. Only a
   * run reading a string has a directory a relative name was found in: the
   * one cpp runs in, which a string's quoted include is searched in first.
   */
  private openedAs(name: string, cwd: string | null): string | null {
    if (isAbsolute(name)) return name;
    if (cwd === null) return null;
    const path = resolve(cwd, name);
    return this.fs.exists(path) ? path : null;
  }

  /**
   * A run that failed when its listing failed too and listed nothing: the
   * listing's message. It is the run's failure with each include found
   * nowhere passed over, which a compiler that stops the list at an `#error`
   * (avr-gcc 7.3) gives where gcc lists the file and reads it empty.
   */
  private reported(
    outcome: IPreprocessOutcome,
    first: IIncludeListing,
  ): IPreprocessOutcome {
    const listedNothing =
      first.outcome.error !== null && first.read.length === 0;
    return outcome.error !== null && listedNothing ? first.outcome : outcome;
  }

  /**
   * Where each of `names`, read as an empty file, would be found if it were
   * added: each directory the run searches, and each directory of a file it
   * read, which is where a quoted include is searched first. A listing does
   * not say which include is quoted, so each counts for both.
   */
  private wouldBeFound(
    names: readonly string[],
    read: readonly string[],
    search: readonly string[],
  ): string[] {
    const directories = new Set([
      ...search,
      ...read.map((path) => dirname(path)),
    ]);
    const absent: string[] = [];
    for (const name of names) {
      for (const directory of directories) {
        const candidate = join(directory, name);
        if (!this.fs.exists(candidate)) absent.push(candidate);
      }
    }
    return absent;
  }

  /** Each file's mtime; null when one is already gone: nothing to key on */
  private modifiedTimes(paths: readonly string[]): [string, number][] | null {
    try {
      return paths.map((path): [string, number] => [
        path,
        this.fs.stat(path).mtimeMs,
      ]);
    } catch {
      return null;
    }
  }

  /**
   * #1844: where a file added would be found ahead of one the run read -- the
   * same name in an earlier directory of its search path -- that does not
   * exist now. A file under several search directories (one inside another)
   * may have been found through any of them, so each counts; a candidate that
   * exists now was not ahead of it.
   */
  private shadowing(
    read: readonly string[],
    search: readonly string[],
    includerOf: ReadonlyMap<string, string> = new Map(),
  ): string[] {
    const absent = new Set<string>();
    for (const file of read) {
      const includer = includerOf.get(file);
      search.forEach((found, k) => {
        if (!file.startsWith(found.endsWith(sep) ? found : found + sep)) return;
        const name = relative(found, file);
        // A quoted include looks in its includer's directory before them all
        const ahead = [
          ...(includer === undefined ? [] : [dirname(includer)]),
          ...search.slice(0, k),
        ];
        for (const dir of ahead) {
          const candidate = join(dir, name);
          if (!this.fs.exists(candidate)) absent.add(candidate);
        }
      });
    }
    return [...absent];
  }

  /**
   * The names a `-M -MT ${DEPS_TARGET}` dependency list holds after the
   * target, unescaped: backslash-newline continuations, `\ ` for a space and
   * `\#` for a `#` in a path
   */
  private static listedOf(text: string): string[] {
    const body = text.replaceAll(/\\\r?\n/g, " ").trim();
    if (!body.startsWith(`${DEPS_TARGET}:`)) return [];
    return body
      .slice(DEPS_TARGET.length + 1)
      .trim()
      .split(/(?<!\\)\s+/)
      .filter((path) => path !== "")
      .map((path) =>
        path
          .replaceAll(String.raw`\ `, " ")
          .replaceAll(String.raw`\#`, "#")
          .replaceAll("$$", "$"),
      );
  }

  private resultOf(
    outcome: IPreprocessOutcome,
    filePath: string,
    options: IPreprocessOptions,
    toolchain: IToolchain,
  ): IPreprocessResult {
    if (outcome.error !== null) {
      return {
        content: "",
        sourceMappings: [],
        success: false,
        error: outcome.error,
        diagnostics: outcome.stderr,
        originalFile: filePath,
        toolchain: toolchain.name,
      };
    }
    // Log warnings to console but don't fail
    if (outcome.stderr.trim()) {
      console.warn(`Preprocessor warnings for ${filePath}:\n${outcome.stderr}`);
    }
    const content = outcome.stdout;
    return {
      // Optionally strip #line directives for cleaner output
      content:
        options.keepLineDirectives === false
          ? LineMarkers.strip(content)
          : content,
      sourceMappings:
        options.keepLineDirectives === false
          ? []
          : this.parseLineDirectives(content),
      success: true,
      originalFile: filePath,
      toolchain: toolchain.name,
    };
  }

  /**
   * The preprocessor's arguments, up to its input: `ownDirectory` is the
   * input file's, which a string on standard input has none of
   */
  private argsFor(
    ownDirectory: string | null,
    options: IPreprocessOptions,
    standIns: readonly string[] = [],
  ): string[] {
    const args: string[] = [
      // #1713: the target's own flags, so cpp defines the macros its compiler does
      ...((options.toolchain ?? this.toolchain)?.flags ?? []),
      "-E", // Preprocess only
      "-P", // Don't generate linemarkers (we'll add them back if needed)
    ];

    // If we want line directives, don't use -P
    if (options.keepLineDirectives !== false) {
      args.pop(); // Remove -P
    }

    // Dump macro definitions (#define list) instead of preprocessed source,
    // to discover function-like macros the normal preprocess would consume.
    if (options.dumpMacros) {
      args.push("-dM");
    }
    if (options.dumpDefines) {
      args.push("-dD");
    }
    if (options.directivesOnly) {
      args.push("-fdirectives-only");
    }

    for (const path of this.searchPath(ownDirectory, options)) {
      args.push(`-I${path}`);
    }

    args.push(...Preprocessor.defineArgs(options.defines));

    // Import predecessor macros (gcc/clang -imacros) so include-order-dependent
    // headers get the guards/attribute macros their includer would have defined
    // first. -imacros keeps only the macros, not the predecessors' declarations,
    // so the output stays scoped to the target file.
    if (options.imacros) {
      for (const macroHeader of options.imacros) {
        args.push("-imacros", resolve(macroHeader));
      }
    }
    // Searched after every real directory: a header added is found first
    for (const standIn of standIns) args.push("-idirafter", standIn);
    return args;
  }

  /** `-D` for each define: `true` names it alone, `false` leaves it out */
  private static defineArgs(defines: IPreprocessOptions["defines"]): string[] {
    const args: string[] = [];
    for (const [key, value] of Object.entries(defines ?? {})) {
      if (value === true) {
        args.push(`-D${key}`);
      } else if (value !== false) {
        args.push(`-D${key}=${value}`);
      }
    }
    return args;
  }

  /**
   * The directories searched for an include, absolute: cpp reading a string
   * runs from another directory than this process (`cwdFor`)
   */
  private searchPath(
    ownDirectory: string | null,
    options: IPreprocessOptions,
  ): string[] {
    return [
      ...this.defaultIncludePaths,
      ...(options.includePaths ?? []),
      ...(ownDirectory === null ? [] : [ownDirectory]),
    ].map((dir) => resolve(dir));
  }

  /** Where cpp runs: a string from a directory with no headers, else here */
  private cwdFor(text: IStringInput | null): string | null {
    return this.stdinOf(text)?.cwd ?? null;
  }

  private stdinOf(
    text: IStringInput | null,
  ): { readonly content: string; readonly cwd: string } | null {
    return text === null
      ? null
      : {
          content: text.content,
          cwd: this.headerFreeDirectory,
        };
  }

  /**
   * Invoke the preprocessor via argv (execFile, NOT a shell). A shell would
   * re-parse -D values that legitimately contain spaces / parentheses (e.g.
   * -DARDUINO_BOARD="Espressif ... (8 MB QD, No PSRAM)"), breaking on the
   * metacharacters. Passing args directly mirrors how the real compiler is
   * invoked and is safe for any value the compiler accepts.
   */
  private async exec(
    toolchain: IToolchain,
    args: readonly string[],
    filePath: string,
    text: IStringInput | null,
  ): Promise<IPreprocessOutcome> {
    try {
      const { stdout, stderr } = await Preprocessor.spawn(
        toolchain.cpp,
        args,
        this.stdinOf(text),
      );
      return { stdout, stderr: stderr ?? "", error: null };
    } catch (error: unknown) {
      // Include stderr in error message for better debugging
      const failure = ExecFailure.of(error);
      return {
        stdout: failure.stdout ?? "",
        stderr: failure.stderr ?? "",
        error: `Preprocessor failed for ${filePath}:\n${failure.message}\n${failure.stderr ?? ""}`,
      };
    }
  }

  /**
   * `execFile` from `stdin.cwd`, handing the process `stdin.content`, or no
   * input. A process that exits before reading its input closes the pipe
   * first; how it exited is the run's answer, so that write's failure is not.
   */
  private static spawn(
    file: string,
    args: readonly string[],
    stdin: {
      readonly content: string | null;
      readonly cwd: string;
      readonly env?: NodeJS.ProcessEnv;
      /** Milliseconds the run may take before it is stopped */
      readonly timeout?: number;
    } | null,
    maxBuffer = HEADER_BUFFER,
  ): Promise<{ stdout: string; stderr: string }> {
    return new Promise((resolvePromise, reject) => {
      const child = execFile(
        file,
        args,
        {
          maxBuffer,
          ...(stdin === null ? {} : { cwd: stdin.cwd }),
          ...(stdin?.env === undefined ? {} : { env: stdin.env }),
          ...(stdin?.timeout === undefined
            ? {}
            : { timeout: stdin.timeout, killSignal: "SIGKILL" as const }),
        },
        (error, stdout, stderr) => {
          if (error === null) {
            resolvePromise({ stdout, stderr });
          } else {
            reject(Object.assign(error, { stdout, stderr }));
          }
        },
      );
      child.stdin?.on("error", () => undefined);
      const content = stdin?.content ?? null;
      if (content === null) child.stdin?.end();
      else child.stdin?.end(content);
    });
  }

  /**
   * Parse #line directives to build source mappings
   * Format: # linenum "filename" [flags]
   */
  private parseLineDirectives(content: string): ISourceMapping[] {
    const mappings: ISourceMapping[] = [];
    const lines = content.split("\n");

    let currentFile = "";
    let currentOriginalLine = 1;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      const marker = LineMarkers.of(line);

      if (marker) {
        currentOriginalLine = marker.line;
        currentFile = marker.file;
      } else if (currentFile) {
        mappings.push({
          preprocessedLine: i + 1,
          originalFile: currentFile,
          originalLine: currentOriginalLine,
        });
        currentOriginalLine++;
      }
    }

    return mappings;
  }
}

export default Preprocessor;
