import GeneratedBanner from "../../utils/GeneratedBanner";
import { basename, dirname, join, resolve } from "node:path";

import Installation from "./Installation";
import type ITargetCatalogFile from "./types/ITargetCatalogFile";
import DatabaseCompilers from "./DatabaseCompilers";
import DatabaseEntryError from "../../utils/DatabaseEntryError";
import CompilerIdentity from "./CompilerIdentity";
import CppEntryPointScanner from "./CppEntryPointScanner";
import DependencyGraph from "./DependencyGraph";
import ReachOrder from "./ReachOrder";
import FileDiscovery from "./FileDiscovery";
import IncludeDiscovery from "./IncludeDiscovery";
import IncludeResolver from "./IncludeResolver";
import MacroIncludes from "./MacroIncludes";
import InputExpansion from "./InputExpansion";
import PlatformIOIni from "./PlatformIOIni";
import EFileType from "./types/EFileType";
import EHeaderLanguage from "./types/EHeaderLanguage";
import type IHeaderSource from "./types/IHeaderSource";
import type IDiscoveredFile from "./types/IDiscoveredFile";
import type ISourceSite from "../../types/ISourceSite";
import CodedErrorText from "../../utils/CodedErrorText";
import type IHeaderInclude from "./types/IHeaderInclude";
import type IHeaderUnit from "./types/IHeaderUnit";
import type IHeaderDirectives from "./types/IHeaderDirectives";
import type IWrittenHeaders from "./types/IWrittenHeaders";
import type IHeaderWalk from "./types/IHeaderWalk";
import type IHeaderRoot from "./types/IHeaderRoot";
import type ICnxIncludeDecision from "./types/ICnxIncludeDecision";
import type IFileSystem from "../../types/IFileSystem";
import type ITranspileError from "../../types/ITranspileError";
import type IInMemorySource from "./types/IInMemorySource";
import type IPipelineFile from "./types/IPipelineFile";
import type IRunAnchor from "./types/IRunAnchor";
import type ITranspilerConfig from "../../types/ITranspilerConfig";
import type THeaderExtension from "../../types/THeaderExtension";
import type TTranspileInput from "../../types/TTranspileInput";
import invariant from "../../utils/invariant";
import IncludeDirectiveText from "../../utils/IncludeDirectiveText";
import OutputExtensions from "../../utils/OutputExtensions";
import type IOutputPaths from "./types/IOutputPaths";
import type IByOutputMode from "./types/IByOutputMode";
import ReadOnceFileSystem from "./ReadOnceFileSystem";
import RunAnchor from "./RunAnchor";
import type ICompileCommand from "./types/ICompileCommand";
import type ICompileSource from "./types/ICompileSource";
import type IJudgedDatabase from "./types/IJudgedDatabase";
import ToolchainFolderLayouts from "../../utils/ToolchainFolderLayouts";
import CnxMarkerDetector from "./CnxMarkerDetector";
import type IFileIncludes from "./types/IFileIncludes";
import type ISourceGraph from "./types/ISourceGraph";
import CnxSourcePath from "../../utils/CnxSourcePath";
import WorkspaceIncluders from "./WorkspaceIncluders";
import type IWorkspaceMemory from "./types/IWorkspaceMemory";
import type IWorkspaceSource from "./types/IWorkspaceSource";
import IncludePath from "../../utils/IncludePath";
import BuildMachine from "../../utils/BuildMachine";
import CrossCompilerVariable from "./CrossCompilerVariable";

/** The configuration a run's discovery reads. */
type TDiscoverySettings = Pick<
  Required<ITranspilerConfig>,
  "input" | "includeDirs" | "defines" | "outDir" | "debugMode"
> &
  // #2104: unset is outDir; "" is the cwd.
  Pick<ITranspilerConfig, "headerOutDir"> &
  // #1844: unset is not false. Unset, C++ in a header makes the run C++;
  // `false` asked for C, and C++ met there is E0507.
  Pick<ITranspilerConfig, "cppRequired"> &
  // #1991: carried onto `SourceGraph.run`. Unset means off, with no target rung.
  Pick<ITranspilerConfig, "parseOnly" | "target" | "pioEnv">;

/** The graph before it is frozen, without the facts gathered beside it. */
type TDiscoveredFiles = Omit<
  ISourceGraph,
  | "includes"
  | "anchor"
  | "run"
  | "targetCatalog"
  | "headerUnit"
  | "compileSources"
> & {
  /** #1844: per header, the headers the walk found it includes */
  readonly headerEdges: ReadonlyMap<string, readonly string[]>;
  /** #985: each header the walk reached that cnx generated */
  readonly generatedHeaders: readonly string[];
  /** #985: whether a header includes one the walk found nowhere */
  readonly headerIncludesUnresolved: boolean;
};

/** A `.cnx` file's includes, resolved but not yet spelled (#1844). */
interface IResolvedFileIncludes {
  readonly resolved: ReturnType<IncludeResolver["resolve"]>;
  readonly quotedIncludeDirectory: string;
}

/** #2745: a `.cnx` file as discovery read it, once */
interface ICnxFileRead {
  readonly content: string;
  /** The search path its includes resolve along */
  readonly searchPaths: readonly string[];
  /** Where a quoted include from it resolves beside */
  readonly quotedIncludeDirectory: string;
}

/**
 * 1.1 Discover: which files exist, their kind, the include graph, topological
 * order and every resolved absolute path (`docs/architecture/README.md` §1),
 * emitted as one frozen `SourceGraph` (#1444).
 *
 * This was Stage 1 of `Transpiler`: about a dozen private methods that wrote
 * five maps onto the orchestrator beside the pipeline input they returned.
 * Those maps were read two stages later, which is why 1.4's `Program` carried
 * four of them (#1452). They are the graph's `includes` now, built by the
 * same code, and nothing after 1.1 resolves an include or reads a file to
 * learn one.
 *
 * One instance per run. Its maps are its own, so two runs cannot share them,
 * which #1721 had to serialize runs to guarantee.
 */
class Discover {
  /**
   * The run's discovery errors: E0509, each at its header's marker (#1542),
   * and E0518 for an input whose cnx extension is not lowercase (#1833).
   */
  private readonly errors: ITranspileError[] = [];

  /**
   * `discoverIncludePaths` answers, per directory, for this run. It reads only
   * the directory of the path it is given, the filesystem and $HOME, none of
   * which change within one run, so the files of one directory share one
   * answer -- and a source run makes this run on every editor request.
   */
  private readonly tiersByDirectory = new Map<string, readonly string[]>();

  /**
   * #1844: each file's includes as resolved, in visiting order. They are
   * spelled for each mode (#1713), because a `.cnx` include names a generated
   * header, whose extension follows the mode 1.2 settles.
   */
  private readonly resolvedIncludes = new Map<string, IResolvedFileIncludes>();

  /** ADR-010, E0975: the first entry whose file cannot be read, or null */
  private unreadable: ITranspileError | null = null;

  /** ADR-010: the compilers the run names, judged before any is run */
  private judged: IJudgedDatabase = {
    compiler: null,
    compilerPath: null,
    entries: [],
    refusal: null,
  };

  private constructor(
    private readonly anchor: IRunAnchor,
    private readonly settings: TDiscoverySettings,
    private readonly fs: IFileSystem,
    private readonly warnings: string[],
    private readonly workspace: IWorkspaceMemory,
  ) {}

  /**
   * 1.1's artifact for one cnx text with no run around it: the editor's
   * symbol list (`lib/parseWithSymbols`). No include is looked up and nothing
   * is read, as before: that request stopped paying for a whole discovery per
   * keystroke when the global registry went (#1378, #1452). The text still
   * enters the pipeline here, so 1.2 takes it from 1.1 like every other text.
   */
  static inMemoryFile(source: string, path: string): IPipelineFile {
    return {
      path,
      source,
      discoveredFile: { path, type: EFileType.Cnx },
      cnxIncludes: [],
      includesForeignHeader: false,
    };
  }

  /**
   * 1.1's artifact for one header text the caller says is C
   * (`lib/parseCHeader`), so 1.2 parses it with the C parser.
   */
  static inMemoryCHeader(text: string): IHeaderSource {
    return { text, language: EHeaderLanguage.C };
  }

  /**
   * Discover a run's files, and anchor it.
   *
   * Branches on input kind:
   * - 'files': filesystem scan, dependency graph, topological sort
   * - 'source': the same discovery, rooted at an in-memory string
   *
   * @param previousAnchor - The last run's anchor, which a run anchored at the
   *   same place reuses (see `RunAnchor.at`)
   * @param warnings - Where discovery's warnings go
   * @param workspace - #2938: what the last source run's search of the
   *   workspace read, which this run's search reads again only where it
   *   changed. Required, so a host cannot leave its memory out unnoticed: a
   *   run that is one of a kind passes an empty one.
   * @returns the frozen graph, the anchor the run's services come from, and
   *   the errors that reject the run. A run with errors goes no further.
   */
  static run(
    input: TTranspileInput,
    previousAnchor: IRunAnchor,
    settings: TDiscoverySettings,
    fs: IFileSystem,
    warnings: string[],
    workspace: IWorkspaceMemory,
  ): {
    readonly graph: ISourceGraph;
    readonly anchor: IRunAnchor;
    readonly errors: readonly ITranspileError[];
  } {
    const root = input.kind === "source" ? Discover._inMemoryRoot(input) : null;
    // #1719: a source run is anchored where its text lives -- its project
    // root, compile database, and the base its `#include`s and guards are
    // measured from -- never at `config.input`, which the editor leaves empty,
    // so its preview was anchored at the parent of the process's cwd.
    const anchor = RunAnchor.at(
      root === null
        ? settings.input
        : join(root.directory, basename(root.path)),
      previousAnchor,
      settings,
      fs,
    );
    // Owner ruling 3: every read 1.1 makes goes through one view, so each
    // file's text is read once. The anchor keeps the host port: it, and its
    // `PathResolver`, outlive this run.
    const discovery = new Discover(
      anchor,
      settings,
      new ReadOnceFileSystem(fs),
      warnings,
      workspace,
    );
    // ADR-010: a compile database that cannot be used (E0973), or one with
    // an entry cnx will not run (E0974), stops the run before any compiler
    // is run
    if (anchor.databaseError === null) {
      discovery.judged = DatabaseCompilers.judge(
        anchor.compileCommands,
        {
          cross: CrossCompilerVariable.compiler(process.env),
          database: anchor.compiler,
        },
        anchor.compileDatabase,
        {
          environment: process.env,
          fs: discovery.fs,
          search: ToolchainFolderLayouts.current(),
          runDirectory: process.cwd(),
        },
      );
    }
    const refusal = anchor.databaseError ?? discovery.judged.refusal;
    if (refusal !== null) discovery.errors.push(refusal);
    const files =
      input.kind === "source" && root !== null
        ? discovery._fromSource(
            root,
            input.includeDirs ?? [],
            input.workspaceDir,
          )
        : discovery._fromFiles();
    const graph = discovery._freeze(files, discovery._translationUnit(files));
    // ADR-010: an entry whose file cannot be read stops the run (E0975)
    if (refusal === null && discovery.unreadable !== null) {
      discovery.errors.push(discovery.unreadable);
    }
    return { graph, anchor, errors: discovery.errors };
  }

  /**
   * Issue #985: every C header the `.cnx` files include, as a translation
   * unit includes it, deduped in first-seen source order.
   */
  private _translationUnit(
    files: Pick<
      TDiscoveredFiles,
      | "cnxFiles"
      | "generatedHeaders"
      | "headerIncludesUnresolved"
      | "includeSearchPaths"
      | "writtenHeaders"
    >,
  ): IHeaderUnit {
    const sites = new Map<string, ISourceSite[]>();
    const unresolvedSystem: string[] = [];
    for (const file of files.cnxFiles) {
      const includes = this.resolvedIncludes.get(file.path);
      invariant(
        includes !== undefined,
        `discovery resolves the includes of every file it reaches (missing ${file.path})`,
      );
      // #1830 review: the directives 1.1 read, so a commented-out header adds
      // nothing to the unit.
      for (const spec of includes.resolved.cHeaderSpecs) {
        const written = sites.get(spec) ?? [];
        if (written.some((site) => site.sourcePath === file.path)) continue;
        const position = includes.resolved.positions.get(
          IncludeDirectiveText.ofSpec(spec),
        );
        invariant(
          position !== undefined,
          `the resolver records where every directive sits (missing ${spec} in ${file.path})`,
        );
        sites.set(spec, [...written, { sourcePath: file.path, ...position }]);
        if (
          written.length === 0 &&
          spec.startsWith("<") &&
          includes.resolved.resolutions.get(
            IncludeDirectiveText.ofSpec(spec),
          ) === null
        ) {
          unresolvedSystem.push(spec);
        }
      }
    }
    const isFile = IncludeDiscovery.includable(
      this.fs,
      new Set(files.writtenHeaders.paths),
    );
    return {
      directives: [...sites.keys()],
      resolutions: new Map(
        [...sites.keys()].map((spec) => {
          const include = IncludeDirectiveText.split(spec);
          invariant(
            include !== null,
            `a unit's directive names a file (${spec})`,
          );
          return [
            IncludeDirectiveText.ofSpec(spec),
            IncludeDiscovery.resolveInclude(
              include.path,
              [...files.includeSearchPaths],
              isFile,
            ),
          ];
        }),
      ),
      sites,
      unresolvedSystem,
      generatedHeaders: files.generatedHeaders,
      searchesSystemPath:
        unresolvedSystem.length > 0 || files.headerIncludesUnresolved,
    };
  }

  /**
   * #1844: each file's include spellings, for a run whose generated headers
   * take `headerExtension`, in the order discovery visited the files.
   */
  private _spelledIncludes(
    headerExtension: THeaderExtension,
    outputs: ReadonlyMap<string, IOutputPaths>,
    headerEdges: ReadonlyMap<string, readonly string[]>,
  ): ReadonlyMap<string, IFileIncludes> {
    const spelled = new Map<string, IFileIncludes>();
    const paths = this.anchor.pathResolver;
    const headerIncludePathFor = (cnxPath: string): string | null =>
      paths.getHeaderIncludePath(cnxPath, headerExtension);
    const writtenIn = (directory: string) => ({
      directory,
      headerPathFor: (cnxPath: string) =>
        paths.headerPathFor(cnxPath, headerExtension),
    });
    // #2151: a run that writes nothing spells from the directory of the
    // `.cnx` (#2272), and the one header with a written place is another
    // project's. Without it that header was named from the other project's
    // header root, which a quoted include does not search.
    const unwrittenIn = (directory: string) => ({
      directory,
      headerPathFor: (cnxPath: string) =>
        paths.otherProjectHeaderPathFor(cnxPath, headerExtension),
    });
    for (const [path, { resolved, quotedIncludeDirectory }] of this
      .resolvedIncludes) {
      const output = outputs.get(path);
      // Issue #1467: PathResolver's answer to "where is this .cnx's header
      // reachable from?", so the include text and the header's location are
      // the same derivation rather than two that happen to agree. #2272/#1473:
      // a quoted include is spelled from where each generated file is written,
      // so the .h and the .c each get their own spelling of it.
      const spelling = IncludeResolver.spell(
        resolved,
        headerExtension,
        headerIncludePathFor,
        output === undefined
          ? unwrittenIn(quotedIncludeDirectory)
          : writtenIn(dirname(output.header)),
      );
      const sourceSpelling =
        output === undefined
          ? spelling
          : IncludeResolver.spell(
              resolved,
              headerExtension,
              headerIncludePathFor,
              writtenIn(dirname(output.source)),
            );
      spelled.set(
        path,
        Object.freeze({
          // Issue #1467: one resolution, read later by the .c
          includeRewrites: sourceSpelling.includeRewrites,
          // #1672: what each directive resolved to, which 2.1's ADR-010 rules read
          resolutions: resolved.resolutions,
          cnxAlternatives: resolved.cnxAlternatives,
          // #1444, owner ruling 1: what each directive's spelling names, which
          // 2.1 and render read rather than classify
          kinds: resolved.kinds,
          // #1435: the directory its quoted includes resolve from, which a
          // generated header spells them relative to (#1725)
          quotedIncludeDirectory,
          // #2272: where its generated header is written, which every quoted
          // include that header carries is spelled relative to
          generatedHeaderDirectory:
            output === undefined
              ? quotedIncludeDirectory
              : dirname(output.header),
          // Issues #497/#854: how this file spells each header and .cnx it
          // includes, which is what its own generated header must say (#1435)
          headerIncludeDirectives: spelling.headerIncludeDirectives,
          writerRelativeIncludes: spelling.writerRelativeIncludes,
          // #1444: what its own generated header includes, from the tokens
          // read here rather than from 1.2's tree in Stage 5
          userIncludes: Object.freeze(spelling.userIncludes),
          cHeaderIncludes: Object.freeze(spelling.cHeaderIncludes),
          cHeaderSpecs: Object.freeze(resolved.cHeaderSpecs),
          cHeaderPaths: Discover._headerClosure(
            resolved.cHeaderPaths,
            headerEdges,
          ),
        }),
      );
    }
    return spelled;
  }

  /**
   * #1881: `roots` and every header the walk found them include, as resolved
   * paths -- what a file's own C includes bring in, as C inlines them.
   */
  private static _headerClosure(
    roots: ReadonlySet<string>,
    headerEdges: ReadonlyMap<string, readonly string[]>,
  ): ReadonlySet<string> {
    const included = new Map<string, readonly string[]>();
    for (const [header, nested] of headerEdges) {
      included.set(resolve(header), nested);
    }
    const reached = new Set<string>();
    const pending = [...roots];
    for (
      let header = pending.pop();
      header !== undefined;
      header = pending.pop()
    ) {
      if (reached.has(header)) continue;
      reached.add(header);
      for (const nested of included.get(header) ?? []) {
        pending.push(resolve(nested));
      }
    }
    return reached;
  }

  /**
   * A source run's root: its text, the path it lives at, and the directory
   * its quoted includes resolve from.
   *
   * #1435: ADR-010 resolves a quoted include from the file it appears in.
   * Text given a path lives at that path, resolved exactly as the root's
   * identity is (against the process's working directory), so where the
   * root IS and where it resolves FROM cannot come apart. `workingDir` is
   * where text with no path is resolved from. One directory, decided here,
   * for discovery and for the 2.1 rules that ask where a quoted include is.
   * An empty path is no path, and is decided so once for both fields.
   */
  private static _inMemoryRoot(
    input: Extract<TTranspileInput, { kind: "source" }>,
  ): IInMemorySource {
    const sourcePath = input.sourcePath === "" ? undefined : input.sourcePath;
    return {
      path: sourcePath ?? "<string>",
      source: input.source,
      directory: sourcePath
        ? dirname(resolve(sourcePath))
        : (input.workingDir ?? process.cwd()),
    };
  }

  /**
   * The artifact, frozen all the way down: the record, its arrays, each file's
   * record and everything under it, and the anchor's facts. Maps are typed
   * read-only, as `Program`'s are, and left as they are: freezing a `Map`
   * stops nothing, since `set` writes no property.
   *
   * #1444 review: this froze two levels. `discoveredFile`, `cnxIncludes`,
   * each header and `anchor.defines` still took writes, and two of those reached
   * past the record written: `anchor.defines` is the `RunAnchor`'s own object,
   * which the next run at that anchor reuses, and a file's `cnxIncludes`
   * entry is the included file's own `discoveredFile`.
   */
  private _freeze(files: TDiscoveredFiles, unit: IHeaderUnit): ISourceGraph {
    const outputs = files.outputs;
    // #2272: a source run writes nothing, so its headers are spelled from the
    // directory each `.cnx` is in, where they would be generated beside it
    const written = (paths: ReadonlyMap<string, IOutputPaths>) =>
      files.writeOutputToDisk ? paths : new Map<string, IOutputPaths>();
    // The compiler the headers are read with: `CNX_CROSS_COMPILER`, else the
    // compile database's. The signedness flag belongs to the database's
    // command line: it describes the driver that line names, so it travels
    // with that driver — an override naming the SAME compiler keeps the
    // flag (it is still the same compiler's build), and only a replacement
    // naming a DIFFERENT one brings its own defaults instead (#1542 ruling
    // 10). "Same compiler" is a binary question, not a spelling one:
    // `/usr/bin/arm-none-eabi-gcc` and `arm-none-eabi-gcc` are one compiler
    // two ways, so `CompilerIdentity` answers it by resolved path, falling
    // back to exact spelling when a name resolves to no file.
    const crossCompiler = CrossCompilerVariable.compiler(process.env);
    return Discover._frozen({
      cnxFiles: files.cnxFiles,
      includedBy: files.includedBy,
      reachOrder: files.reachOrder,
      headerFiles: files.headerFiles,
      // #1713: the text the walk read, which 1.2 hands the target's compiler
      headerTexts: files.headerTexts,
      headerIncludes: files.headerIncludes,
      headerEdges: files.headerEdges,
      headerUnit: unit,
      headerSearchPaths: files.headerSearchPaths,
      includeSearchPaths: files.includeSearchPaths,
      includes: {
        c: this._spelledIncludes(
          OutputExtensions.forCppMode(false).header,
          written(outputs.c),
          files.headerEdges,
        ),
        cpp: this._spelledIncludes(
          OutputExtensions.forCppMode(true).header,
          written(outputs.cpp),
          files.headerEdges,
        ),
      },
      anchor: {
        directory: this.anchor.directory,
        projectRoot: this.anchor.projectRoot,
        otherProjectPaths: this._otherProjectPaths(files.cnxFiles),
        defines: this.anchor.defines,
        // ADR-049's build-system rung, from the text discovery read. The
        // build machine's environment too: PlatformIO appends its
        // PLATFORMIO_DEFAULT_ENVS to default_envs (#1794)
        platformio: this.anchor.projectRoot
          ? PlatformIOIni.read(this.anchor.projectRoot, this.fs, process.env)
          : null,
        compileDatabase: this.anchor.compileDatabase,
        configuredCompiler: this.judged.compiler,
        configuredCompilerPath: this.judged.compilerPath,
        charFlag:
          crossCompiler === null ||
          (this.anchor.compiler !== null &&
            CompilerIdentity.sameBinary(
              crossCompiler,
              this.anchor.compiler,
              process.env,
              this.fs,
            ))
            ? this.anchor.charFlag
            : null,
      },
      writeOutputToDisk: files.writeOutputToDisk,
      outputs,
      writtenHeaders: files.writtenHeaders,
      targetCatalog: this._targetCatalog(),
      compileSources: this._compileSources(outputs),
      run: {
        debugMode: this.settings.debugMode,
        parseOnly: this.settings.parseOnly ?? false,
        ...(this.settings.cppRequired === undefined
          ? {}
          : { cppRequired: this.settings.cppRequired }),
        // Serve and the host pass "" for "no target" or "no environment";
        // it names nothing, so 1.4 is handed only a name or nothing.
        target: {
          option: this.settings.target || undefined,
          pioEnv: this.settings.pioEnv || undefined,
        },
      },
    });
  }

  /**
   * ADR-015: each file the compile database builds, with its text, but each
   * that is this program's output, in either
   * language: one this run generates, whose text the run replaces, and one
   * whose banner says cnx generated it from a source of this run, wherever
   * it is -- a copy, a link, an old output directory. Its functions are
   * this program's, an older text of them, and not another's. A file cnx
   * generated for another program is compiled as it is, so it is one. Each
   * carries the compiler it is read with and its arguments, as the entry
   * was judged (ADR-010). A file that cannot be read is none: the first, in
   * the database's order, is E0975, which stops the run.
   */
  private _compileSources(
    outputs: IByOutputMode<ReadonlyMap<string, IOutputPaths>>,
  ): ICompileSource[] {
    const generated = new Set(
      [...outputs.c.values(), ...outputs.cpp.values()].map((paths) =>
        resolve(paths.source),
      ),
    );
    // The banner records the source by its name alone
    const programSources = new Set(
      [...outputs.c.keys(), ...outputs.cpp.keys()].map((path) =>
        basename(path),
      ),
    );
    const isProgramOutput = (text: string): boolean => {
      const marker = CnxMarkerDetector.findMarker(text);
      return marker !== null && programSources.has(marker.sourcePath);
    };
    const reads = this.anchor.compileCommands
      .map((command, index) => ({ command, run: this.judged.entries[index] }))
      .filter((judged) => !generated.has(resolve(judged.command.file)))
      .map((judged) => ({
        ...judged,
        text: this._textOf(judged.command.file),
      }));
    const missing = reads.find((read) => read.text === null);
    if (missing !== undefined) {
      this.unreadable = this._unreadableFile(missing.command);
    }
    return reads
      .flatMap((read) =>
        read.text === null || isProgramOutput(read.text)
          ? []
          : [{ ...read, text: read.text }],
      )
      .map((read) => ({
        ...read.command,
        text: read.text,
        driver: read.run.driver,
        args: read.run.args,
      }));
  }

  /** E0975 at `command`, whose file cannot be read */
  private _unreadableFile(command: ICompileCommand): ITranspileError {
    const database = this.anchor.compileDatabase;
    const shown = DatabaseEntryError.fileOf(database, command.file);
    return DatabaseEntryError.of(
      "E0975",
      database,
      command,
      this.fs.exists(command.file)
        ? `its file '${shown}' cannot be read`
        : `its file '${shown}' is not there`,
      DatabaseEntryError.UNREADABLE_HELP,
    );
  }

  /**
   * #2151: why the run may not write `output`, generated from `cnxPath`. A
   * place the run does not name, in another project or beside a source in no
   * project, is not the run's to change beyond the build artifacts there.
   */
  private _refusalOf(
    cnxPath: string,
    output: string,
    notGenerated: boolean,
  ): string[] {
    const paths = this.anchor.pathResolver;
    if (!paths.writesElsewhere(cnxPath, output)) return [];
    if (!paths.placedInOwnProject(cnxPath, output)) {
      return [
        CodedErrorText.of(
          "E0986",
          `'${output}' is left as it is: the config of the project that holds '${cnxPath}' names a directory outside that project`,
        ),
      ];
    }
    return notGenerated
      ? [
          CodedErrorText.of(
            "E0985",
            `'${output}' is left as it is: it is outside this run's project, and the file that is there does not say that cnx generated it`,
          ),
        ]
      : [];
  }

  /**
   * Whether a file is at `output` that does not say cnx generated it. The one
   * reading of it: E0985 and a clean both go by this answer.
   */
  private _notGenerated(output: string): boolean {
    if (!this.fs.exists(output) || !this.fs.isFile(output)) return false;
    const text = this._textOf(output);
    return text === null || !GeneratedBanner.marker().test(text);
  }

  private _textOf(path: string): string | null {
    try {
      return this.fs.readFile(path);
    } catch {
      return null;
    }
  }

  /**
   * ADR-049: the catalog this compiler ships, found by `Installation`, and the
   * machine the run is on, which settles the row `host` names
   */
  private _targetCatalog(): ITargetCatalogFile {
    const path = Installation.catalog(this.fs);
    return {
      path,
      text: this.fs.readFile(path),
      buildMachinePlatform: BuildMachine.platform(),
    };
  }

  /**
   * #2151: the path each cnx file of another project has within that
   * project, by the file's resolved path. A file in no project is not here.
   */
  private _otherProjectPaths(
    files: readonly IPipelineFile[],
  ): ReadonlyMap<string, string> {
    const paths = this.anchor.pathResolver;
    const found = new Map<string, string>();
    for (const file of files) {
      const path = paths.pathInOwnProject(file.path);
      if (path !== null) found.set(resolve(file.path), path);
    }
    return found;
  }

  /**
   * #1991: where each file's output goes in a run of one mode (#1713). A
   * source run's file is named by its basename, as a files run names a file
   * outside every input directory.
   */
  private _outputs(
    files: readonly IDiscoveredFile[],
    cppMode: boolean,
    writeOutputToDisk: boolean,
  ): ReadonlyMap<string, IOutputPaths> {
    const extensions = OutputExtensions.forCppMode(cppMode);
    const paths = this.anchor.pathResolver;
    return new Map(
      files.map((file): [string, IOutputPaths] => {
        const source = paths.getOutputPath(file, extensions.source);
        const header = paths.getHeaderOutputPath(file, extensions.header);
        // A source run writes nothing, so it reads no file at these paths
        const notGenerated = {
          source: writeOutputToDisk && this._notGenerated(source),
          header: writeOutputToDisk && this._notGenerated(header),
        };
        return [
          file.path,
          {
            // #2272/#1473: relative to the .c, so it does not depend on which
            // entry pulled the file in
            selfInclude: writeOutputToDisk
              ? IncludePath.relative(dirname(source), header)
              : CnxSourcePath.withExtension(
                  basename(file.path),
                  extensions.header,
                ),
            source,
            header,
            sourceTree: paths.sourceTree(file.path, source),
            headerTree: paths.headerTree(file.path, header),
            refusals: {
              source: writeOutputToDisk
                ? this._refusalOf(file.path, source, notGenerated.source)
                : [],
              header: writeOutputToDisk
                ? this._refusalOf(file.path, header, notGenerated.header)
                : [],
            },
            notGenerated,
          },
        ];
      }),
    );
  }

  /**
   * Freeze plain objects and arrays all the way down, and leave each `Map` as
   * it is. The graph holds no cycle: an include edge names the included
   * file's `IDiscoveredFile`, which refers to nothing.
   */

  private static _frozen<T>(value: T): T {
    if (typeof value !== "object" || value === null || value instanceof Map) {
      return value;
    }
    for (const child of Object.values(value)) {
      Discover._frozen(child);
    }
    return Object.freeze(value);
  }

  /**
   * Stage 1 for a `{ kind: "files" }` run: the entry point, then every file
   * its includes reach.
   */
  private _fromFiles(): TDiscoveredFiles {
    const entryPath = resolve(this.settings.input);

    // Check if this is a C/C++ entry point
    if (InputExpansion.isCppEntryPoint(entryPath)) {
      return this._fromCppEntryPoint(entryPath);
    }

    // Step 1: Discover entry point file (original .cnx entry point logic)
    const cnxFiles: IDiscoveredFile[] = [];
    const fileByPath = new Map<string, IDiscoveredFile>();

    const entryFile = FileDiscovery.discoverFile(entryPath, this.fs);
    if (entryFile?.type === EFileType.RejectedCnx) {
      return this._rejectedInput(entryPath);
    }
    if (entryFile?.type !== EFileType.Cnx) {
      return Discover._noCnxFiles();
    }
    cnxFiles.push(entryFile);
    fileByPath.set(resolve(entryFile.path), entryFile);

    // Step 2: Build dependency graph, resolve headers, and return pipeline input
    return this._buildFiles(cnxFiles, fileByPath);
  }

  /**
   * Discover cnx files from a C/C++ entry point.
   *
   * Scans the include tree for headers with cnx generation markers,
   * extracts the source .cnx paths, and returns them for transpilation.
   */
  private _fromCppEntryPoint(entryPath: string): TDiscoveredFiles {
    // #1706: the entry point's search path and each discovered .cnx file's
    // are the ones .cnx discovery computes, discovered tiers included.
    const searchPaths = this._searchPathsFor(entryPath, []);

    const scanner = new CppEntryPointScanner(searchPaths, this.fs, (cnxPath) =>
      this._searchPathsFor(cnxPath, []),
    );
    const scanResult = scanner.scan(entryPath);

    // #1541: these are ERRORS, and they now behave like it. They were pushed
    // onto `this.warnings`, which exited 0 with zero output files while the
    // same fault reached through a quoted include is E0506 and exits 1.
    //
    // #1542: and they are reported, not thrown. A throw reached the user at
    // `1:0` behind `Pipeline failed:`; each error now carries its header's
    // marker as its position, as every other diagnostic carries its own.
    //
    // The warnings are kept beside them: the scan collects `#include "x.h" not
    // found (from ...)` and `Could not read <path>`, and a missing cnx source
    // is very often downstream of exactly those. A marker found with no source
    // also sets `noCnxFound`, so the errors are checked first: the run is
    // rejected, not told "No cnx source files found".
    this.warnings.push(...scanResult.warnings);

    if (scanResult.errors.length > 0) {
      this.errors.push(...scanResult.errors);
      return Discover._noCnxFiles();
    }

    if (scanResult.noCnxFound) {
      return Discover._noCnxFiles();
    }

    // Convert discovered .cnx paths to IDiscoveredFile array
    const cnxFiles: IDiscoveredFile[] = scanResult.cnxSources.map((path) => ({
      path,
      type: EFileType.Cnx,
    }));

    // Build fileByPath map for dependency resolution
    const fileByPath = new Map<string, IDiscoveredFile>();
    for (const cnxFile of cnxFiles) {
      fileByPath.set(resolve(cnxFile.path), cnxFile);
    }

    // Scanner discovers .cnx files via header markers in the C/C++ include tree.
    // _buildFiles then resolves direct .cnx-to-.cnx includes (e.g.,
    // #include "utils.cnx") which the scanner visits but doesn't add to sources.
    return this._buildFiles(cnxFiles, fileByPath);
  }

  /**
   * #1833: E0518 for the run's input, files or source. No
   * directive names the input, so it is placed at `1:0`, as every diagnostic
   * about the run is (E0510, E0511, E0515); #1847 decides that form for all
   * of them.
   */
  private _rejectedInput(path: string): TDiscoveredFiles {
    const rejection = CnxSourcePath.rejection(
      basename(path),
      "rename the file.",
    );
    invariant(rejection !== null, `${path} is a rejected cnx path`);
    this.errors.push({
      sourcePath: path,
      line: 1,
      column: 0,
      message: CodedErrorText.of(rejection.code, rejection.message),
      helpText: rejection.helpText,
      severity: "error",
    });
    return Discover._noCnxFiles();
  }

  /** Discovery's answer when it finds no cnx file to transpile. */
  private static _noCnxFiles(): TDiscoveredFiles {
    return {
      cnxFiles: [],
      includedBy: [],
      reachOrder: [],
      headerFiles: [],
      headerSearchPaths: new Map(),
      headerIncludes: [],
      headerEdges: new Map(),
      generatedHeaders: [],
      headerIncludesUnresolved: false,
      headerTexts: new Map(),
      includeSearchPaths: [],
      writeOutputToDisk: true,
      outputs: { c: new Map(), cpp: new Map() },
      writtenHeaders: { paths: [], includers: new Map() },
    };
  }

  /**
   * Stage 1 for a `{ kind: "source" }` run: the same discovery as files mode,
   * rooted at text that is supplied rather than read.
   *
   * #1435: this resolved only the root itself and walked the rest with a
   * second walker. That walker rebuilt each include's search path without the
   * PlatformIO and Arduino tiers, read files around the injected filesystem,
   * collected no header an include pulled in, and did not know the root was
   * already in the run -- so a cyclic include enqueued the root a second time
   * and declared it twice (E0203). Discovery is one loop now, and the root is
   * in its graph from the start, so a back edge to it is an edge.
   *
   * @param callerIncludeDirs - The input's own include directories. They are
   *   the run's, as `config.includeDirs` are: every file the root reaches
   *   searches them, not the root alone.
   */
  private _fromSource(
    entry: IInMemorySource,
    callerIncludeDirs: readonly string[],
    workspaceDir: string | undefined,
  ): TDiscoveredFiles {
    if (CnxSourcePath.isRejected(entry.path)) {
      return this._rejectedInput(entry.path);
    }
    const root: IDiscoveredFile = {
      path: entry.path,
      type: EFileType.Cnx,
    };
    const discovered = this._buildFiles(
      [root],
      new Map([[resolve(entry.path), root]]),
      entry,
      callerIncludeDirs,
    );

    // The root is the one file this run generates; everything it reaches only
    // contributes symbols. Source mode uses the basename for a self-include, to
    // match files mode.
    const reached = new Set(
      discovered.cnxFiles.map((file) => resolve(file.path)),
    );
    return {
      ...discovered,
      cnxFiles: discovered.cnxFiles.map((file) =>
        file.path === entry.path
          ? { ...file, source: entry.source }
          : { ...file, symbolOnly: true },
      ),
      // A file the root reaches is a file of the run already
      includedBy:
        workspaceDir === undefined
          ? []
          : WorkspaceIncluders.of(
              resolve(entry.path),
              resolve(workspaceDir),
              this.fs,
              this.workspace,
              (file) => this._cnxIncludesOf(file, callerIncludeDirs),
            ).filter((file) => !reached.has(file.path)),
    };
  }

  /**
   * #2938: the `.cnx` files a file of the workspace includes, resolved as
   * the run resolves its own files' includes: along that file's search path,
   * beside that file (`_readCnxFile`).
   */
  private _cnxIncludesOf(
    file: IWorkspaceSource,
    callerIncludeDirs: readonly string[],
  ): string[] {
    const read = this._readCnxFile(
      { path: file.path, type: EFileType.Cnx },
      callerIncludeDirs,
      { ...file, directory: dirname(file.path) },
    );
    return new IncludeResolver(
      [...read.searchPaths],
      this.fs,
      read.quotedIncludeDirectory,
    )
      .resolveCnx(read.content)
      .cnxIncludes.map((included) => resolve(included.path));
  }

  /**
   * Build the graph from the cnx files discovered so far.
   *
   * Processes includes, builds dependency graph, resolves headers transitively,
   * and converts to pipeline files. Used by both .cnx and C/C++ entry point paths.
   *
   * @param callerIncludeDirs - A source run's own include directories, which
   *   every file of the run searches (see `_fromSource`).
   */
  private _buildFiles(
    cnxFiles: IDiscoveredFile[],
    fileByPath: Map<string, IDiscoveredFile>,
    inMemory?: IInMemorySource,
    callerIncludeDirs: readonly string[] = [],
  ): TDiscoveredFiles {
    // The files the run starts from. `cnxFiles` grows below, so they are
    // taken before it does.
    const roots = cnxFiles.map((file) => resolve(file.path));
    const headerRoots = new Map<string, IHeaderRoot>();
    const headerIncludes: IHeaderInclude[] = [];
    const depGraph = new DependencyGraph();

    const directForeignHeaderFiles = new Set<string>();
    // #1435: the include graph, kept. It is resolved here once, with the full
    // search path, and 1.4 takes every file's visibility closure over it.
    const includesByPath = new Map<string, IDiscoveredFile[]>();
    // #1835 review: the text discovery read, which 1.2 parses -- one read, so
    // a save between the passes cannot give them different directives.
    const sourcesByPath = new Map<string, string>();
    // #1723: every file's search path, merged in discovery order.
    const includeSearchPaths = new Set<string>();
    const inMemoryOf = (file: IDiscoveredFile) =>
      inMemory?.path === file.path ? inMemory : undefined;
    // #2745: each file as read once, with its `.cnx` includes as decided once
    const readByPath = new Map<
      string,
      ICnxFileRead & {
        readonly cnxDecisions: ReadonlyMap<string, ICnxIncludeDecision>;
      }
    >();
    // The run's `.cnx` files, by their `.cnx` includes. `cnxFiles` grows as
    // includes are found, so this visits the closure.
    for (const cnxFile of cnxFiles) {
      const cnxPath = resolve(cnxFile.path);
      depGraph.addFile(cnxPath);
      const read = this._readCnxFile(
        cnxFile,
        callerIncludeDirs,
        inMemoryOf(cnxFile),
      );
      const resolver = new IncludeResolver(
        [...read.searchPaths],
        this.fs,
        read.quotedIncludeDirectory,
      );
      includesByPath.set(
        cnxPath,
        Discover._processCnxIncludes(
          resolver.resolveCnx(read.content),
          cnxPath,
          depGraph,
          cnxFiles,
          fileByPath,
        ),
      );
      readByPath.set(cnxPath, { ...read, cnxDecisions: resolver.cnxDecisions });
    }

    // #2151: the whole cnx include graph says where the run enters each other
    // project, which places that project's files
    this.anchor.pathResolver.enter(
      new Map(
        [...includesByPath].map(([path, included]): [string, string[]] => [
          path,
          included.map((file) => file.path),
        ]),
      ),
    );

    // Issue #580: Sort files topologically for correct cross-file const inference
    const sortedCnxFiles = this._sortFilesByDependency(depGraph, fileByPath);

    // #1991: where each file's output goes, in each mode (#1713). #2272: a
    // source run writes nothing.
    const writeOutputToDisk = inMemory === undefined;
    const outputs = {
      c: this._outputs(sortedCnxFiles, false, writeOutputToDisk),
      cpp: this._outputs(sortedCnxFiles, true, writeOutputToDisk),
    };
    // #2745: a header the run writes is decided by the run, in either mode
    const written = new Set(
      [...outputs.c.values(), ...outputs.cpp.values()].map((paths) =>
        resolve(paths.header),
      ),
    );

    // #2745: each file's includes, knowing every header the run writes, which
    // only the whole closure says: an include of one resolves to it before a
    // run has written it, as after. Its `.cnx` includes are read as the first
    // pass decided them, so this pass resolves the closure that pass found.
    for (const cnxFile of cnxFiles) {
      const cnxPath = resolve(cnxFile.path);
      const discovered = readByPath.get(cnxPath);
      invariant(
        discovered !== undefined,
        `discovery reads every file of the closure it found (missing ${cnxFile.path})`,
      );
      const resolved = new IncludeResolver(
        [...discovered.searchPaths],
        this.fs,
        discovered.quotedIncludeDirectory,
        written,
        discovered.cnxDecisions,
      ).resolve(discovered.content);
      this.resolvedIncludes.set(cnxFile.path, {
        resolved,
        quotedIncludeDirectory: discovered.quotedIncludeDirectory,
      });
      sourcesByPath.set(cnxPath, discovered.content);
      for (const searchPath of discovered.searchPaths) {
        includeSearchPaths.add(searchPath);
      }
      if (resolved.hasForeignInclude) {
        directForeignHeaderFiles.add(cnxPath);
      }
      Discover._collectHeaders(
        resolved,
        cnxFile.path,
        discovered.searchPaths,
        headerRoots,
        headerIncludes,
      );
    }

    // Resolve headers transitively, each along its includer's search path.
    const allHeaders = this._resolveHeadersTransitively(
      [...headerRoots.values()],
      written,
    );

    // Convert IDiscoveredFile[] to IPipelineFile[] (disk-based, all get code gen)
    const pipelineFiles: IPipelineFile[] = sortedCnxFiles.map((f) => {
      const cnxIncludes = includesByPath.get(resolve(f.path));
      invariant(
        cnxIncludes !== undefined,
        `discovery resolves the includes of every file it sorts (missing ${f.path})`,
      );
      const source = sourcesByPath.get(resolve(f.path));
      invariant(
        source !== undefined,
        `discovery reads the text of every file it sorts (missing ${f.path})`,
      );
      return {
        path: f.path,
        source,
        discoveredFile: f,
        cnxIncludes,
        includesForeignHeader: directForeignHeaderFiles.has(resolve(f.path)),
      };
    });

    // ADR-016: the order the run reaches each file's text, under the paths
    // the files are declared under (#1435)
    const reachOrder = ReachOrder.of(
      roots,
      new Map(
        [...includesByPath].map(([path, includes]) => [
          path,
          includes.map((file) => resolve(file.path)),
        ]),
      ),
    ).map((path) => {
      const file = fileByPath.get(path);
      invariant(
        file !== undefined,
        `discovery lists every file it reaches (missing ${path})`,
      );
      return file.path;
    });

    return {
      cnxFiles: pipelineFiles,
      includedBy: [],
      reachOrder,
      headerFiles: allHeaders.headers,
      headerSearchPaths: allHeaders.searchPaths,
      headerIncludes,
      headerEdges: allHeaders.edges,
      generatedHeaders: allHeaders.generated,
      headerIncludesUnresolved: allHeaders.includesUnresolved,
      headerTexts: allHeaders.texts,
      includeSearchPaths: [...includeSearchPaths],
      writeOutputToDisk,
      outputs,
      writtenHeaders: allHeaders.writtenHeaders,
    };
  }

  /**
   * Read one `.cnx` file -- the one place discovery decides such a file's
   * text, its directory and its search path, which its includes resolve
   * along. What each directive resolves to is recorded, so 2.1's ADR-010
   * rules read that answer rather than resolve the include again (#1672),
   * and the text read here is the text 1.2 parses, so the two cannot see
   * different directives (#1835 review). The search path is
   * `_searchPathsFor`'s, which a C/C++ entry point's marker scan uses too
   * (#1706).
   *
   * #1435: every file in a run comes through here, including the root of a
   * source run, whose text is `inMemory.source` and whose directory is
   * `inMemory.directory`. The search path is the same computation for every
   * file: the directory, then the caller's include directories (a source
   * run's own, which every file it reaches searches), then everything
   * `discoverIncludePaths` finds from the file's directory (the project tiers,
   * PlatformIO libdeps and Arduino libraries), then the configured ones. An
   * in-memory root used to get a path without the PlatformIO and Arduino
   * tiers, so the editor preview could not see a library the CLI compiled.
   *
   * @returns the text, the search path its includes resolve along -- which
   *   the C headers this file reaches are searched along too (#1723) -- and
   *   the directory a quoted include resolves beside
   */
  private _readCnxFile(
    cnxFile: IDiscoveredFile,
    callerIncludeDirs: readonly string[],
    inMemory: IInMemorySource | undefined,
  ): ICnxFileRead {
    const sourceDir = inMemory?.directory ?? dirname(cnxFile.path);
    return {
      content: inMemory?.source ?? this.fs.readFile(cnxFile.path),
      searchPaths: this._searchPathsFor(
        join(sourceDir, basename(cnxFile.path)),
        callerIncludeDirs,
      ),
      quotedIncludeDirectory: sourceDir,
    };
  }

  /**
   * The search path a file's includes resolve along: its directory, then the
   * caller's include directories, then everything `discoverIncludePaths`
   * finds from that directory (the project tiers, PlatformIO libdeps and
   * Arduino libraries), then the configured ones. The one computation for a
   * `.cnx` file (#1435) and for a C/C++ entry point (#1706), which built a
   * list of its own without the tiers.
   *
   * @param file - The file, or where an in-memory file lives
   */
  private _searchPathsFor(
    file: string,
    callerIncludeDirs: readonly string[],
  ): string[] {
    return IncludeResolver.buildSearchPaths(
      dirname(file),
      this.anchor.includeDirs,
      [...callerIncludeDirs, ...this._tiersFor(file)],
    );
  }

  /**
   * What `discoverIncludePaths` finds from `file`'s directory, walked once
   * per directory per run.
   */
  private _tiersFor(file: string): readonly string[] {
    const directory = dirname(resolve(file));
    const cached = this.tiersByDirectory.get(directory);
    if (cached !== undefined) {
      return cached;
    }
    const tiers = IncludeDiscovery.discoverIncludePaths(
      file,
      this.fs,
      process.env,
    );
    this.tiersByDirectory.set(directory, tiers);
    return tiers;
  }

  /**
   * Sort files topologically and convert paths to IDiscoveredFile array.
   */
  private _sortFilesByDependency(
    depGraph: DependencyGraph,
    fileByPath: Map<string, IDiscoveredFile>,
  ): IDiscoveredFile[] {
    const sortedPaths = depGraph.getSortedFiles();
    this.warnings.push(...depGraph.getWarnings());

    const sortedFiles: IDiscoveredFile[] = [];
    for (const path of sortedPaths) {
      const file = fileByPath.get(path);
      if (file) {
        sortedFiles.push(file);
      }
    }
    return sortedFiles;
  }

  /**
   * Process cnx includes from resolved includes.
   * Issue #461: Collect included .cnx files for symbol resolution
   * Issue #580: Track dependencies for topological sorting
   *
   * @returns this file's direct includes, each as the run's own entry for that
   *   file (#1435), so 1.4's visibility closure keys on the same paths the
   *   files were declared under.
   */
  private static _processCnxIncludes(
    resolved: { cnxIncludes: IDiscoveredFile[] },
    cnxPath: string,
    depGraph: DependencyGraph,
    cnxFiles: IDiscoveredFile[],
    fileByPath: Map<string, IDiscoveredFile>,
  ): IDiscoveredFile[] {
    const direct: IDiscoveredFile[] = [];
    for (const cnxInclude of resolved.cnxIncludes) {
      const includePath = resolve(cnxInclude.path);

      depGraph.addDependency(cnxPath, includePath);

      // Don't add if already in the list.
      //
      // Issue #1134: identity here is the RESOLVED PATH, never the basename.
      // Keying on the basename made can/config.cnx and uart/config.cnx the same
      // file, so the second was dropped from the compilation entirely — the
      // transpiler exited 0 and emitted cnx source syntax into the C output.
      // `fileByPath` indexes `cnxFiles` by exactly that path, on every route.
      const existing = fileByPath.get(includePath);
      if (!existing) {
        cnxFiles.push(cnxInclude);
        fileByPath.set(includePath, cnxInclude);
      }
      direct.push(existing ?? cnxInclude);
    }
    return direct;
  }

  /**
   * Record each header a `.cnx` file includes as a root of the header walk.
   *
   * #1435: this skipped any header whose BASENAME matched a cnx file of the
   * run, a guess from when discovery scanned whole directories and every `.h`
   * beside a `.cnx` was "likely generated output" (77d2a9903). A basename is
   * not an identity -- the #1134 shape -- so `uart.cnx` wrapping ESP-IDF's
   * `<driver/uart.h>` lost the vendor header and failed with E0422. A header
   * the transpiler generated is identified by the marker it carries, and
   * `IncludeResolver.resolveHeadersTransitively` already skips it on that.
   *
   * #1723: each header keeps the search path of the first file that reached
   * it, and its own includes are searched along that path.
   */
  private static _collectHeaders(
    resolved: ReturnType<IncludeResolver["resolve"]>,
    sourcePath: string,
    searchPaths: readonly string[],
    headerRoots: Map<string, IHeaderRoot>,
    headerIncludes: IHeaderInclude[],
  ): void {
    const seen = new Set<string>();
    for (const header of resolved.headers) {
      if (seen.has(header.path)) continue;
      seen.add(header.path);
      // #1844: and where this file includes it, for E0507
      const include = resolved.included.find(
        (entry) => entry.absolutePath === resolve(header.path),
      );
      const position =
        include &&
        resolved.positions.get(IncludeDirectiveText.join(include.includeInfo));
      invariant(
        position !== undefined,
        `the resolver records the directive of every header it resolves (missing ${header.path})`,
      );
      headerIncludes.push({
        header: header.path,
        site: { sourcePath, ...position },
      });
      if (!headerRoots.has(header.path)) {
        headerRoots.set(header.path, { file: header, searchPaths });
      }
    }
  }

  /**
   * Every header the run reaches, each resolved along its includer's search
   * path.
   *
   * #1444: this handed the walk the orchestrator's `processedHeaders` as the
   * walk's starting `visited` set. Only Stage 2 wrote that set, after
   * discovery, and every run cleared it before discovery began, so the walk
   * always started from an empty one. The walk's own `visited` set is the cycle
   * guard, and it is unchanged.
   *
   * #2504: an include a macro names is followed too, along every file the
   * macro can name. A file the walk finds may define more such macros, so it
   * walks again until it learns none. What it learned is kept: a later walk
   * that reaches a header along another path does not forget its macros, so
   * the spellings only grow and the walks end.
   */
  private _resolveHeadersTransitively(
    roots: ReadonlyArray<IHeaderRoot>,
    written: ReadonlySet<string>,
  ): IHeaderWalk & { writtenHeaders: IWrittenHeaders } {
    const walk = (
      macroIncludes: ReturnType<typeof MacroIncludes.spellings>,
    ): IHeaderWalk =>
      IncludeResolver.resolveHeadersTransitively(roots, {
        onDebug: this.settings.debugMode
          ? (msg) => console.log(`[DEBUG] ${msg}`)
          : undefined,
        fs: this.fs,
        macroIncludes,
        written,
      });
    const texts = new Map<string, string>();
    let spellings = MacroIncludes.spellings([], this.anchor.defines);
    let resolved = walk(spellings);
    for (;;) {
      // The text each walk read, so a header is read once per walk
      for (const [path, text] of resolved.texts) {
        texts.set(resolve(path), text);
      }
      const learned = MacroIncludes.spellings(
        texts.values(),
        this.anchor.defines,
      );
      if (MacroIncludes.count(learned) === MacroIncludes.count(spellings))
        break;
      spellings = learned;
      resolved = walk(spellings);
    }
    this.warnings.push(...resolved.warnings);
    const realpath = this.fs.realpath?.bind(this.fs);
    return {
      ...resolved,
      headers: resolved.headers.map((header) =>
        Object.freeze({
          ...header,
          realPath: Discover._realPathOf(header.path, realpath),
        }),
      ),
      writtenHeaders: {
        paths: [...written],
        includers: Discover._includersOfWritten(resolved),
      },
    };
  }

  /**
   * #2745: each header whose includes reach one the run writes, at any depth,
   * in the walk's order, with its directives: the ones 1.2 hands the
   * compiler as text
   */
  private static _includersOfWritten(walked: {
    readonly headers: readonly IDiscoveredFile[];
    readonly edges: ReadonlyMap<string, readonly string[]>;
    readonly directives: ReadonlyMap<string, IHeaderDirectives>;
    readonly includingWritten: ReadonlySet<string>;
  }): ReadonlyMap<string, IHeaderDirectives> {
    const includedBy = new Map<string, string[]>();
    for (const [header, nested] of walked.edges) {
      for (const included of nested) {
        includedBy.set(included, [...(includedBy.get(included) ?? []), header]);
      }
    }
    const reached = new Set(walked.includingWritten);
    const pending = [...walked.includingWritten];
    for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
      for (const includer of includedBy.get(next) ?? []) {
        if (reached.has(includer)) continue;
        reached.add(includer);
        pending.push(includer);
      }
    }
    return new Map(
      walked.headers
        .filter((header) => reached.has(header.path))
        .map((header) => {
          const directives = walked.directives.get(header.path);
          invariant(
            directives !== undefined,
            `the walk reads the directives of every header it reaches (missing ${header.path})`,
          );
          return [header.path, directives];
        }),
    );
  }

  /** The path itself when the file system cannot follow it */
  private static _realPathOf(
    path: string,
    realpath: ((path: string) => string) | undefined,
  ): string {
    try {
      return realpath === undefined ? path : realpath(path);
    } catch {
      return path;
    }
  }
}

export default Discover;
