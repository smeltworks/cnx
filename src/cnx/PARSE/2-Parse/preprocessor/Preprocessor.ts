/**
 * C/C++ Preprocessor
 * Runs the system preprocessor on C/C++ files before parsing
 */

import {
  dirname,
  extname,
  isAbsolute,
  join,
  relative,
  resolve,
  sep,
} from "node:path";
import type IAskedHeader from "./types/IAskedHeader";
import type IAnsweringToolchain from "./types/IAnsweringToolchain";
import type IToolchain from "./types/IToolchain";
import IPreprocessResult from "./types/IPreprocessResult";
import IPreprocessOptions from "./types/IPreprocessOptions";
import DependencyList from "../../../utils/DependencyList";
import ExecFailure from "../../../utils/ExecFailure";
import type IPreprocessCacheEntry from "./types/IPreprocessCacheEntry";
import type ICachedRun from "./types/ICachedRun";
import type IStandIn from "./types/IStandIn";
import IFileSystem from "../../../types/IFileSystem";
import LineMarkers from "./LineMarkers";
import AskedHeaders from "./AskedHeaders";
import ListedFileTimes from "./ListedFileTimes";
import PreprocessCache from "./PreprocessCache";
import AsIncludedUnit from "./AsIncludedUnit";
import CompilerProcess from "./CompilerProcess";
import type IHeaderPreprocessor from "./types/IHeaderPreprocessor";
import type ICompilerCandidate from "../../../types/ICompilerCandidate";
import type IIncludeListing from "./types/IIncludeListing";
import type ICompilerRunWriter from "./types/ICompilerRunWriter";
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

/**
 * Records a run: its outcome, the files it read, each with the mtime it had
 * before it was read, and the includes found nowhere that it read as empty
 */
type TKeepRun = (
  outcome: IPreprocessOutcome,
  read: readonly string[],
  deps: [string, number][],
  names: readonly string[],
) => void;

/**
 * What opens the key of a build unit's run in the cache of runs, so that it is
 * no header's: a header's key opens with its compiler's name and is shorter
 */
const UNIT_RUN = "unit";

/** The `-MT` target the dependency list is printed for */
const DEPS_TARGET = "cnx";

/** What the directory a run writes its dependency list in is named from */
const LISTED_RUN_PREFIX = "cnx-run-list-";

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

/** The most output a header's run may print */
const HEADER_BUFFER = 50 * 1024 * 1024;

/**
 * What a run reads: its input arguments, and the string on stdin if any.
 * `listed` is the input a listing reads: a file named absolute, so that every
 * file the compiler finds is listed absolute and a relative name is one it
 * found nowhere, whatever directory this process runs in.
 */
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

  private readonly toolchain: IAnsweringToolchain | null;

  private readonly fs: IFileSystem;

  /** Where cpp reads a string from: a directory that holds no header */
  private readonly headerFreeDirectory: string;

  /** Where each run is kept, so a warm run starts none (#1844) */
  private readonly cache: PreprocessCache<IPreprocessCacheEntry> | null;
  /** ADR-015: what each file the build compiles calls, so a warm run starts none */
  private readonly unitCache: PreprocessCache<IUnitCacheEntry> | null;
  private readonly writer: ICompilerRunWriter;
  /** What each file's mtime was when a run of this preprocessor listed it */
  private readonly listed = new ListedFileTimes();
  /** By path: the mtime a file had when it was read, and what it asks about (`AskedHeaders.of`) */
  private readonly asked = new Map<
    string,
    readonly [mtimeMs: number, asked: readonly IAskedHeader[] | null]
  >();

  /** Each compiler a bare name was found as, when none was chosen */
  private readonly found: () => readonly ICompilerCandidate[];

  /**
   * #1713: the host constructs one for the compiler 1.2 chose for the run's
   * target; `toolchain` is null when that compiler is not installed. It is
   * constructed for every run, and a run may read no header, so nothing here
   * asks the compiler anything.
   */
  constructor(
    fs: IFileSystem,
    toolchain: IAnsweringToolchain | null,
    settings: {
      readonly headerFreeDirectory: string;
      readonly cache: PreprocessCache<IPreprocessCacheEntry> | null;
      readonly unitCache?: PreprocessCache<IUnitCacheEntry> | null;
      /** How a run makes the files of its own: its list, and its empty files */
      readonly writer: ICompilerRunWriter;
      /**
       * Each compiler the bare name was found as, when none was chosen. The
       * call asks each for its version, so only a report of them makes it.
       */
      readonly found?: () => readonly ICompilerCandidate[];
    },
  ) {
    this.fs = fs;
    this.toolchain = toolchain;
    this.headerFreeDirectory = settings.headerFreeDirectory;
    this.cache = settings.cache;
    this.unitCache = settings.unitCache ?? null;
    this.writer = settings.writer;
    this.found = settings.found ?? (() => []);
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
    return this.found();
  }

  /**
   * Preprocess a C/C++ file
   */
  async preprocess(
    filePath: string,
    options: IPreprocessOptions = {},
  ): Promise<IPreprocessResult> {
    const asIncluded = await AsIncludedUnit.read(this, filePath, options);
    return asIncluded ?? this.run(filePath, options, null);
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
   * none. So is what the run printed (`unitRun`): `read` depends on the
   * program (`unit.key`), the run does not, so another program's reading
   * starts no compiler either.
   */
  async readUnit(
    unit: IUnitRun,
    read: (content: string) => IFrameworkCalls | string,
  ): Promise<TUnitReading> {
    const toolchain = this.toolchain;
    if (toolchain === null) {
      return { kind: "unread", why: "its compiler is not available" };
    }
    const place = this.unitCache && {
      cache: this.unitCache,
      key: PreprocessCache.keyOf([
        ...Preprocessor.identity(toolchain),
        unit.args,
        unit.directory,
        unit.file,
        unit.key,
      ]),
    };
    const kept = place?.cache.lookup(place.key) ?? null;
    if (kept !== null) return { kind: "read", calls: kept.calls };
    const run = await this.unitRun(toolchain, unit);
    if (typeof run === "string") return { kind: "unread", why: run };
    const calls = read(run.stdout);
    if (typeof calls === "string") return { kind: "unread", why: calls };
    if (run.valid !== null) {
      place?.cache.record(place.key, { calls, ...run.valid });
    }
    return { kind: "read", calls };
  }

  /**
   * What `unit`'s own command prints when it preprocesses, or why it prints
   * nothing. `valid` is what keeps it true, null when it cannot be kept.
   *
   * It is the same for every program, so it is kept by the command alone, in
   * the cache of runs, by the rule a header's run is kept by
   * (`startedUnchanged`). The file it compiles is known before the start.
   *
   * Where nothing is kept, neither runs nor readings, it is one start and
   * nothing is worked out about it.
   */
  private async unitRun(
    toolchain: IAnsweringToolchain,
    unit: IUnitRun,
  ): Promise<
    { readonly stdout: string; readonly valid: ICachedRun | null } | string
  > {
    if (this.cache === null && this.unitCache === null) {
      const run = await this.unitStart(toolchain, unit);
      return typeof run === "string"
        ? run
        : { stdout: run.stdout, valid: null };
    }
    // Only a run that is kept has a key made: it asks the compiler's version
    const place = this.cache && {
      cache: this.cache,
      key: PreprocessCache.keyOf([
        UNIT_RUN,
        ...Preprocessor.identity(toolchain),
        unit.args,
        unit.directory,
        unit.file,
      ]),
    };
    const kept = place?.cache.lookup(place.key) ?? null;
    if (kept !== null) {
      return {
        stdout: kept.stdout,
        valid: { deps: kept.deps, absent: kept.absent },
      };
    }
    let failure = "";
    const whole = await this.startedUnchanged(
      [resolve(unit.directory, unit.file)],
      async () => {
        const run = await this.unitStart(toolchain, unit);
        if (typeof run === "string") {
          failure = run;
          return null;
        }
        const valid = this.unitValidity(unit, run);
        return {
          started: { run, absent: valid?.absent ?? [] },
          deps: valid?.deps ?? null,
        };
      },
    );
    if (whole === null) return failure;
    const { run, absent } = whole.started;
    if (whole.deps === null) return { stdout: run.stdout, valid: null };
    const valid = { deps: whole.deps, absent };
    place?.cache.record(place.key, { ...run, error: null, ...valid });
    return { stdout: run.stdout, valid };
  }

  /** One start of `unit`'s command: what it printed, or why it failed */
  private async unitStart(
    toolchain: IAnsweringToolchain,
    unit: IUnitRun,
  ): Promise<{ readonly stdout: string; readonly stderr: string } | string> {
    try {
      return await CompilerProcess.run(
        toolchain.cpp,
        [...unit.args, "-E", "-v"],
        {
          content: null,
          cwd: unit.directory,
          env: SearchList.environment(),
          silence: UnitFailure.SILENCE_MILLISECONDS,
          stop: unit.stop,
        },
        UnitFailure.BUFFER,
      );
    } catch (error) {
      return UnitFailure.why(error);
    }
  }

  /**
   * The rule every kept run goes by. The files a run read are known only
   * once it is over, and one may have been saved after the run read it. So a
   * start is kept when each file was seen, before it began, with the mtime it
   * has now (`ListedFileTimes`): none changed meanwhile. `input`, the files
   * known to be read before any start, are seen then. Else the files are seen
   * now and it is started once more, kept by the same rule; a run whose files
   * change under both starts is given what it printed and is not kept.
   *
   * `start` is one start: what it made, and the files it read with the mtime
   * each has now, null when they cannot keep it. The answer is the start
   * that counts, its `deps` null unless it is to be kept. Null when a start
   * gives null, which the caller knows the meaning of.
   */
  private async startedUnchanged<S>(
    input: readonly string[],
    start: () => Promise<{
      readonly started: S;
      readonly deps: [string, number][] | null;
    } | null>,
    again = true,
  ): Promise<{
    readonly started: S;
    readonly deps: [string, number][] | null;
  } | null> {
    const known = this.modifiedTimes(input);
    if (known !== null) this.listed.remember(known);
    const began = this.listed.begin();
    const once = await start();
    if (once === null || once.deps === null) return once;
    if (this.listed.unchangedSince(once.deps, began)) return once;
    return again
      ? this.startedUnchanged(input, start, false)
      : { started: once.started, deps: null };
  }

  /**
   * What keeps `unit`'s `run` true; null when it cannot be kept: a file it
   * read cannot be stat'd, or it asks about a header that is not known, in
   * one of those files or in an argument of its command (`AskedHeaders`).
   *
   * Besides the files it read: a directory the command names that does not
   * exist is searched once it does, so its coming to exist ends the run's
   * truth as a file added ahead does. And each place a header it asks about
   * with `__has_include` would be found stays as it is, there or not.
   */
  private unitValidity(
    unit: IUnitRun,
    run: { readonly stdout: string; readonly stderr: string },
  ): {
    readonly deps: [string, number][];
    readonly absent: readonly string[];
  } | null {
    if (AskedHeaders.inArguments(unit.args)) return null;
    const reads = LineMarkers.readsOf(run.stdout, unit.directory);
    const files = new Set([resolve(unit.directory, unit.file), ...reads.files]);
    const read = this.modifiedTimes([...files]);
    if (read === null) return null;
    const list = SearchList.of(run.stderr);
    const search = [...list.quoted, ...list.angled].map((directory) =>
      resolve(unit.directory, directory),
    );
    // A header the command forces in is looked for where the run ran, before
    // the search list, whichever way the command spells `-include`. The one
    // the compiler reads before all is not, and counts too: one path more.
    const first = Preprocessor.besideIncluders(reads.includerOf);
    for (const file of reads.forced) first.set(file, resolve(unit.directory));
    const asked = this.askedPlaces(read, search);
    if (asked === null) return null;
    // One that is asked about and then included is among the files read
    const there = this.modifiedTimes(
      asked.there.filter((place) => !files.has(place)),
    );
    if (there === null) return null;
    return {
      deps: [...read, ...there],
      absent: [
        ...this.shadowing(reads.files, search, first),
        ...list.nonexistent.map((directory) =>
          resolve(unit.directory, directory),
        ),
        ...asked.missing,
      ],
    };
  }

  /**
   * Every place where a header that one of `files` asks about with
   * `__has_include` would be found over `search` (`AskedHeaders.places`), as
   * those that are `there` now and those that are `missing`. Null when a file
   * asks about a header that is not known.
   */
  private askedPlaces(
    files: readonly (readonly [string, number])[],
    search: readonly string[],
  ): { readonly there: string[]; readonly missing: string[] } | null {
    const every: IAskedHeader[] = [];
    for (const [file, mtimeMs] of files) {
      const asked = this.askedBy(file, mtimeMs);
      if (asked === null) return null;
      every.push(...asked);
    }
    const beside = [...new Set(files.map(([file]) => dirname(file)))];
    const places = new Set(AskedHeaders.places(every, beside, search));
    const there: string[] = [];
    const missing: string[] = [];
    for (const place of places) {
      (this.fs.exists(place) ? there : missing).push(place);
    }
    return { there, missing };
  }

  /**
   * What `file` asks about, read once for each mtime it has; null when that
   * is not known: its text does not say, or cannot be read.
   */
  private askedBy(
    file: string,
    mtimeMs: number,
  ): readonly IAskedHeader[] | null {
    const known = this.asked.get(file);
    if (known?.[0] === mtimeMs) return known[1];
    let asked: readonly IAskedHeader[] | null = null;
    try {
      asked = AskedHeaders.of(this.fs.readFile(file));
    } catch {
      // Not known: as a file that asks about a header it does not name
    }
    this.asked.set(file, [mtimeMs, asked]);
    return asked;
  }

  /**
   * What tells one compiler's runs from another's, for a cache key: the
   * compiler, and where the environment has it search (`SearchList.searched`),
   * which no argument says. It asks the compiler its version, so only a run
   * that is kept has a key made.
   */
  private static identity(toolchain: IAnsweringToolchain): readonly unknown[] {
    return [
      toolchain.name,
      toolchain.cpp,
      toolchain.version(),
      toolchain.target ?? null,
      SearchList.searched(),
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
    const toolchain = this.toolchain;
    if (toolchain === null) {
      return {
        content: "",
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
    const args = Preprocessor.argsFor(
      toolchain,
      text === null ? dirname(filePath) : null,
      options,
    );
    const cache = cached ? this.cache : null;
    let outcome: IPreprocessOutcome;
    if (cache) {
      const key = PreprocessCache.keyOf([
        ...Preprocessor.identity(toolchain),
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
   * Run, and record the outcome under `key` with every file the run read and
   * the mtime each had before it was read: a file saved after that is newer
   * than its entry, so the next run misses.
   *
   * One start gives the outcome and the files (`runListed`), which are known
   * only once it is over, so it is kept by the rule of `startedUnchanged`:
   * a start that read another file than the one before it -- an include
   * added between the two -- is not kept. A header that is a file is known
   * before the start. A run that read no file, or one that is gone by now,
   * has nothing to be recorded with.
   *
   * A run whose start fails, or writes no list, is listed apart
   * (`runListedApart`).
   */
  private async runRecorded(
    toolchain: IAnsweringToolchain,
    filePath: string,
    options: IPreprocessOptions,
    key: string,
    cache: PreprocessCache<IPreprocessCacheEntry>,
    run: IRunInput,
  ): Promise<IPreprocessOutcome> {
    const own = run.text === null ? dirname(filePath) : null;
    const keep: TKeepRun = (outcome, read, deps, names) => {
      const search = Preprocessor.searchPath(toolchain, own, options);
      cache.record(key, {
        ...outcome,
        deps,
        absent: [
          ...this.shadowing(
            read,
            search,
            Preprocessor.besideIncluders(
              LineMarkers.readsOf(outcome.stdout, this.cwdFor(run.text) ?? ".")
                .includerOf,
            ),
          ),
          ...this.wouldBeFound(names, read, search),
        ],
      });
    };
    const whole = await this.startedUnchanged(
      run.text === null ? [resolve(filePath)] : [],
      async () => {
        const listed = await this.runListed(toolchain, filePath, options, run);
        if (listed === null) return null;
        const deps = this.modifiedTimes(listed.read);
        return { started: listed, deps: deps?.length ? deps : null };
      },
    );
    if (whole === null) {
      return this.runListedApart(toolchain, filePath, options, run, keep);
    }
    const { outcome, read } = whole.started;
    if (whole.deps !== null) keep(outcome, read, whole.deps, []);
    return outcome;
  }

  /**
   * A run whose one start failed, or wrote no list: its files are listed by a
   * start of their own (`-M -MG`), then it is run. An include found nowhere
   * is read as an empty file (`ignoringMissing`), and where adding it would be
   * found is recorded as absent. A run with one that cannot be is not
   * recorded: where it would be found is not known. Nor is one whose listing
   * may hold a file such a name climbed to: the key does not say so, and a run
   * after it would be given that file's text.
   */
  private async runListedApart(
    toolchain: IAnsweringToolchain,
    filePath: string,
    options: IPreprocessOptions,
    run: IRunInput,
    keep: TKeepRun,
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
    if (deps !== null) this.listed.remember(deps);
    const outcome =
      ignored?.outcome ??
      this.reported(
        await this.exec(
          toolchain,
          [...Preprocessor.argsFor(toolchain, own, options), ...run.input],
          filePath,
          run.text,
        ),
        first,
      );
    const known =
      first.missing.length === 0 || ignored?.listing.openedPathsKnown === true;
    if (known && listed.read.length > 0 && deps !== null) {
      keep(outcome, listed.read, deps, ignored?.names ?? []);
    }
    return outcome;
  }

  /**
   * One start that runs and lists the files it read (`-MD -MF`): the list is
   * written to a file of the run's own, removed once it is read. Null when
   * the run fails or writes no list: a failed run's list stops where it
   * failed, and only `-M` lists an include found nowhere (`-MG`). Null too
   * when no directory can be made for the list (`TMPDIR` names none, or one
   * that cannot be written): the run is then listed apart, which writes none.
   *
   * The input is named as the run names it, so the outcome is the run's own.
   * No include is missing from a run that passed, so a relative name in its
   * list is a file found from the directory cpp ran in.
   */
  private async runListed(
    toolchain: IAnsweringToolchain,
    filePath: string,
    options: IPreprocessOptions,
    run: IRunInput,
  ): Promise<{
    readonly outcome: IPreprocessOutcome;
    readonly read: readonly string[];
  } | null> {
    const own = run.text === null ? dirname(filePath) : null;
    const cwd = this.cwdFor(run.text);
    const made = this.listDirectory();
    if (made === null) return null;
    try {
      const list = join(made, "list.d");
      const outcome = await this.exec(
        toolchain,
        [
          ...Preprocessor.argsFor(toolchain, own, options),
          "-MD",
          "-MF",
          list,
          "-MT",
          DEPS_TARGET,
          ...run.input,
        ],
        filePath,
        run.text,
      );
      if (outcome.error !== null || !this.fs.exists(list)) return null;
      const read = DependencyList.namesOf(
        this.fs.readFile(list),
        DEPS_TARGET,
      ).map((name) => (cwd === null ? resolve(name) : resolve(cwd, name)));
      return { outcome, read };
    } finally {
      this.writer.deleteDirectory(made);
    }
  }

  /** A new directory for one run's list; null when none can be made */
  private listDirectory(): string | null {
    try {
      return this.writer.temporaryDirectory(LISTED_RUN_PREFIX);
    } catch {
      return null;
    }
  }

  /**
   * A run that failed, again with each include found nowhere read as an
   * empty file, when that is what failed it; else as it failed
   */
  private async recovered(
    toolchain: IAnsweringToolchain,
    filePath: string,
    options: IPreprocessOptions,
    run: IRunInput,
  ): Promise<IPreprocessOutcome> {
    const first = await this.listing(toolchain, filePath, options, run);
    const own = run.text === null ? dirname(filePath) : null;
    const failed = (): Promise<IPreprocessOutcome> =>
      this.exec(
        toolchain,
        [...Preprocessor.argsFor(toolchain, own, options), ...run.input],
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
    toolchain: IAnsweringToolchain,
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
            [
              ...Preprocessor.argsFor(toolchain, own, options, standIns),
              ...run.input,
            ],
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
    toolchain: IAnsweringToolchain,
    filePath: string,
    options: IPreprocessOptions,
    run: IRunInput,
    placed: readonly IStandIn[] = [],
  ): Promise<IIncludeListing> {
    const own = run.text === null ? dirname(filePath) : null;
    const standIns = placed.map((standIn) => standIn.searched);
    // A name climbing out of its root must be listed as found through it
    const cwd = this.cwdFor(run.text);
    const keepOpened =
      placed.length === 0 ? [] : toolchain.openedPathFlags(cwd);
    const outcome = await this.exec(
      toolchain,
      [
        ...Preprocessor.argsFor(
          toolchain,
          own,
          { ...options, dumpMacros: false },
          standIns,
        ),
        ...(keepOpened ?? []),
        "-M",
        "-MG",
        "-MT",
        DEPS_TARGET,
        ...run.listed,
      ],
      filePath,
      run.text,
    );
    const read: string[] = [];
    const missing: string[] = [];
    for (const name of DependencyList.namesOf(outcome.stdout, DEPS_TARGET)) {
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
    return { outcome, read, missing, openedPathsKnown: keepOpened !== null };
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
   * The directory each file a file included was looked for in before the
   * search list: a quoted include looks beside its includer first
   */
  private static besideIncluders(
    includerOf: ReadonlyMap<string, string>,
  ): Map<string, string> {
    return new Map(
      [...includerOf].map(([file, includer]) => [file, dirname(includer)]),
    );
  }

  /**
   * #1844: where a file added would be found ahead of one the run read -- the
   * same name in an earlier directory of its search path -- that does not
   * exist now. A file under several search directories (one inside another)
   * may have been found through any of them, so each counts; a candidate that
   * exists now was not ahead of it. `firstIn` is the directory each file was
   * looked for in before them all.
   */
  private shadowing(
    read: readonly string[],
    search: readonly string[],
    firstIn: ReadonlyMap<string, string> = new Map(),
  ): string[] {
    const absent = new Set<string>();
    for (const file of read) {
      const first = firstIn.get(file);
      search.forEach((found, k) => {
        if (!file.startsWith(found.endsWith(sep) ? found : found + sep)) return;
        const name = relative(found, file);
        const ahead = [
          ...(first === undefined ? [] : [first]),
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

  private resultOf(
    outcome: IPreprocessOutcome,
    filePath: string,
    options: IPreprocessOptions,
    toolchain: IToolchain,
  ): IPreprocessResult {
    if (outcome.error !== null) {
      return {
        content: "",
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
      success: true,
      originalFile: filePath,
      toolchain: toolchain.name,
    };
  }

  /**
   * The preprocessor's arguments, up to its input: `ownDirectory` is the
   * input file's, which a string on standard input has none of
   */
  private static argsFor(
    toolchain: IAnsweringToolchain,
    ownDirectory: string | null,
    options: IPreprocessOptions,
    standIns: readonly string[] = [],
  ): string[] {
    const args: string[] = [
      // #1713: the target's own flags, so cpp defines the macros its compiler does
      ...(toolchain.flags ?? []),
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

    for (const path of Preprocessor.searchPath(
      toolchain,
      ownDirectory,
      options,
    )) {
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
  private static searchPath(
    toolchain: IAnsweringToolchain,
    ownDirectory: string | null,
    options: IPreprocessOptions,
  ): string[] {
    return [
      ...toolchain.defaultIncludePaths(),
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
      const { stdout, stderr } = await CompilerProcess.run(
        toolchain.cpp,
        args,
        this.stdinOf(text),
        HEADER_BUFFER,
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
}

export default Preprocessor;
