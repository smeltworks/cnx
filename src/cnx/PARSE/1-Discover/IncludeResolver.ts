import { dirname, resolve } from "node:path";

import CnxMarkerDetector from "./CnxMarkerDetector";
import IncludeDirectiveText from "../../utils/IncludeDirectiveText";
import IncludeDiscovery from "./IncludeDiscovery";
import MacroIncludes from "./MacroIncludes";
import DirectiveLines from "../../utils/DirectiveLines";
import type IHeaderDirectives from "./types/IHeaderDirectives";
import type IHeaderIncludeSite from "./types/IHeaderIncludeSite";
import IncludeRewriter from "../../utils/IncludeRewriter";
import CnxSourcePath from "../../utils/CnxSourcePath";
import IncludePath from "../../utils/IncludePath";
import FileDiscovery from "./FileDiscovery";
import type THeaderExtension from "../../types/THeaderExtension";
import IDiscoveredFile from "./types/IDiscoveredFile";
import type IHeaderRoot from "./types/IHeaderRoot";
import type IHeaderWalk from "./types/IHeaderWalk";
import type ICnxIncludeDecision from "./types/ICnxIncludeDecision";
import type IIncludeDirectiveSite from "./types/IIncludeDirectiveSite";
import EFileType from "./types/EFileType";
import DependencyGraph from "./DependencyGraph";
import IFileSystem from "../../types/IFileSystem";

/**
 * The header extensions ADR-010 admits, and the cnx source each names:
 * E0504 asks whether `ext.cnx` is where an include of `ext.h` would find it.
 */
const ADMITTED_HEADER = /\.(h|hpp)$/i;

/**
 * Result of resolving includes from source content
 */
interface IResolvedIncludes {
  /** C/C++ headers to parse for symbol collection */
  headers: IDiscoveredFile[];

  /** cnx files to parse for symbol collection */
  cnxIncludes: IDiscoveredFile[];

  /**
   * Whether any include brings in names this transpiler cannot see -- a C/C++
   * header, or an include that resolved to nothing and does not name cnx
   * source (an unresolved `<system.h>` is silently ignored, and its names still
   * exist at compile time; an unresolved `.cnx` supplies no C or C++ names).
   *
   * #1399 review: consumed by the E0426/E0427 precondition. Recorded HERE
   * because this class already decides what each directive IS; the analyzer's
   * own attempt re-derived it from `#include` token text, became a third
   * spelling of "is this a cnx include?", and was the one that disagreed
   * with this class. `headers` alone cannot answer it -- `<stdio.h>` resolves to
   * nothing on most systems and so appears in no list at all, which is exactly
   * how `FILE` slipped through.
   */
  hasForeignInclude: boolean;

  /**
   * #1672: the file every directive this resolver read resolved to, or null,
   * keyed by `IncludeDirectiveText.join`. 2.1's E0506 reads it rather
   * than resolving the include a second time.
   */
  resolutions: Map<string, string | null>;

  /**
   * #1672: for each include of a header ADR-010 admits whose cnx source
   * the same form of include would find, that source's spelling (`ext.cnx`
   * for `ext.h`), keyed like `resolutions`. 2.1's E0504 reads it.
   */
  cnxAlternatives: Map<string, string>;

  /**
   * The kind of file each directive's spelling names, by its extension, keyed
   * like `resolutions` (#1444, owner ruling 1). The one classification of an
   * include: 2.1's ADR-010 rules and render read it, and neither classifies a
   * spelling itself. A directive 1.2 parsed always has an entry.
   */
  kinds: Map<string, EFileType>;

  /**
   * The file's other includes -- every directive that does not name cnx
   * source -- exactly as written, in source order.
   *
   * Issue #424: a macro from one of these can appear inside a generated
   * declaration -- `u32[DEVICE_COUNT] devices` becomes
   * `extern uint32_t devices[DEVICE_COUNT]`. Such a header only compiles for a
   * translation unit that already included the macro's source, so when the
   * generated header names a macro it must carry the include itself. Kept apart
   * from `userIncludes` because it is added conditionally: propagating every C
   * include into every header would put implementation-only dependencies into
   * the public interface. Issue #985's translation-unit recovery reads it too.
   */
  cHeaderIncludes: string[];
  cHeaderSpecs: string[];
  cHeaderPaths: Set<string>;

  /**
   * #1844: every file this resolver categorized, in the order it met them.
   * `spell` names each one's header once the run's mode is settled: a `.cnx`
   * include's spelling depends on the generated header's extension, and 1.1
   * knows that only after it has judged every header the run reaches.
   */
  included: IResolvedInclude[];

  /** #1844: the directives that name cnx source, in source order. */
  cnxDirectives: string[];

  /**
   * #1844: where each directive sits in the file, keyed like `resolutions`.
   * E0507 is reported at the one that reached a C++ header.
   */
  positions: Map<string, { line: number; column: number }>;
}

/** #1844: one file an include resolved to, before its header is spelled. */
interface IResolvedInclude {
  readonly absolutePath: string;
  readonly includeInfo: { readonly path: string; readonly isLocal: boolean };
  readonly isCnx: boolean;
  /** #1725: a quoted include found beside the file that wrote it */
  readonly besideWriter: boolean;
}

/**
 * #2272/#1473: the generated file a file's includes are spelled for -- its
 * `.h` or its `.c` -- and where the header for each `.cnx` is written.
 */
interface IIncludeWriter {
  /** The directory the generated file is written to */
  readonly directory: string;
  readonly headerPathFor: (cnxPath: string) => string;
}

/**
 * How a file spells the headers it includes, given the run's generated-header
 * extension (#1844: spelled after 1.1 settles the run's mode).
 */
interface IIncludeSpelling {
  /**
   * Issue #497: Map from resolved header path to original include directive.
   * Used to include C headers (instead of forward declarations) when their
   * types are used in public interfaces.
   * Example: "/abs/path/data-types.h" => '#include "data-types.h"'
   */
  headerIncludeDirectives: Map<string, string>;

  /**
   * Issue #1467: for each `.cnx` include, the author's spelling mapped to the
   * path the generated header is actually reachable at, relative to the header
   * output root -- e.g. `"utils.cnx"` => `"Display/utils.h"`. #2272/#1746: or
   * relative to the generated file, for a quoted include found beside the
   * `.cnx` -- a C header's own path then, e.g. `"dev.h"` => `"../../src/dev.h"`.
   *
   * Recorded here because this class is where an include's spelling and its
   * RESOLVED file are both in hand; every consumer downstream has one or the
   * other. The value comes from the owner injected as `headerIncludePathFor`,
   * never from the spelling: those were derived independently in three places,
   * and agreed only because all three copied what the author typed.
   */
  includeRewrites: Map<string, string>;

  /**
   * #1725: for each quoted include that resolved beside the file that wrote
   * it -- so its spelling is relative to that file -- the absolute file the
   * spelling names: the header, or for a `.cnx` the header generated for it:
   * where 1.1 writes it (#2272), or, with no writer known, beside the `.cnx`
   * when the output root does not reach it. Keyed like
   * `headerIncludeDirectives`.
   *
   * Another file that needs the same header spells it relative to ITSELF from
   * this. Copying the spelling gave `src/main.h` lib/a.cnx's `"dev.h"`, which
   * names `src/dev.h` from there. A spelling that resolved along the search
   * path is not recorded: it is valid wherever that path is, and re-spelling it
   * relative to a file would climb into an SDK or a library directory.
   */
  writerRelativeIncludes: Map<string, string>;

  /**
   * The file's other includes, as its generated file names them, in source
   * order: a quoted C header found beside the `.cnx` is named from where that
   * file is written (#1746), and any other directive is kept as written.
   */
  cHeaderIncludes: string[];

  /**
   * The file's `.cnx` includes, each rendered as the include its generated
   * header carries: the author's directive with its path replaced by the
   * header `includeRewrites` names, or by the extension swap when it
   * names none (#1467). In source order, the author's spacing and form kept.
   *
   * Issue #589 / #941: these define types used in function signatures, so the
   * generated header needs them. #1444: derived here, from the tokens this
   * resolver lexes, rather than from 1.2's tree in Stage 5.
   */
  userIncludes: string[];
}

/**
 * Unified include resolution for the cnx Pipeline
 *
 * This class encapsulates the complete include resolution workflow,
 * used by the unified `transpile()` entry point for both file and source modes.
 *
 * Key responsibilities:
 * - Extract #include directives from source content
 * - Resolve include paths using search directories
 * - Categorize resolved files into headers vs cnx includes
 * - Deduplicate resolved files by path
 *
 * @example
 * const resolver = new IncludeResolver(['/path/to/includes'], fs, '/path/to/src');
 * const result = resolver.resolve('#include "header.h"');
 * // result.headers contains resolved header files
 */
class IncludeResolver {
  private readonly resolvedPaths: Set<string> = new Set();
  private readonly fs: IFileSystem;
  /** #2745: each `.cnx` include this resolver decided or was handed */
  private readonly decided = new Map<string, ICnxIncludeDecision>();

  /**
   * #1725: the directory a quoted include from the file being resolved
   * resolves beside (ADR-010). Required since #1835's review: its `null`
   * default served only tests, and with no directory a quoted cnx include
   * was searched like any other -- a second rule beside #1672's one.
   */
  private readonly quotedIncludeDirectory: string;

  /**
   * @param quotedIncludeDirectory #1725: see the field above.
   * @param written #2745: each header the run writes, by absolute path. An
   *   include of one resolves to it whether or not a file is there yet, as
   *   the header walk's do, so the answer does not depend on an earlier run.
   * @param cnxDecisions #2745: the file's `.cnx` includes as `resolveCnx`
   *   decided them, which `resolve` reads rather than resolving them again
   */
  constructor(
    private readonly searchPaths: string[],
    fs: IFileSystem,
    quotedIncludeDirectory: string,
    private readonly written: ReadonlySet<string> = new Set(),
    cnxDecisions: ReadonlyMap<string, ICnxIncludeDecision> = new Map(),
  ) {
    this.fs = fs;
    this.quotedIncludeDirectory = quotedIncludeDirectory;
    for (const [directive, decision] of cnxDecisions) {
      this.decided.set(directive, decision);
    }
  }

  /**
   * Extract includes from source content and resolve them to files
   *
   * @param content - A `.cnx` file's content. Its directives are read as the
   *   grammar reads them (#1745), so C header text does not belong here.
   * @returns Resolved includes categorized by type
   */
  resolve(content: string): IResolvedIncludes {
    return this._resolve(
      IncludeDiscovery.directivesWithPositionsOf(content),
      () => true,
    );
  }

  /**
   * #2745: only the `.cnx` includes in `content`, each decided once. The
   * run's closure is found from them before any header is resolved, since
   * which headers the run writes depends on it. Hand `cnxDecisions` to the
   * resolver that resolves the file's every include, so it reads them.
   */
  resolveCnx(content: string): IResolvedIncludes {
    return this.resolveCnxDirectives(
      IncludeDiscovery.directivesWithPositionsOf(content),
    );
  }

  /**
   * #2938: `resolveCnx` for a text whose directives are already read, as
   * `IncludeDiscovery.directivesWithPositionsOf` reads them
   */
  resolveCnxDirectives(
    directives: readonly IIncludeDirectiveSite[],
  ): IResolvedIncludes {
    return this._resolve(directives, IncludeResolver._namesCnx);
  }

  /** #2745: each `.cnx` include this resolver decided or was handed */
  get cnxDecisions(): ReadonlyMap<string, ICnxIncludeDecision> {
    return this.decided;
  }

  private _resolve(
    sites: readonly IIncludeDirectiveSite[],
    reads: (includeInfo: { path: string; isLocal: boolean }) => boolean,
  ): IResolvedIncludes {
    const result: IResolvedIncludes = {
      headers: [],
      cnxIncludes: [],
      resolutions: new Map<string, string | null>(),
      cnxAlternatives: new Map<string, string>(),
      kinds: new Map<string, EFileType>(),
      cHeaderIncludes: [],
      cHeaderSpecs: [],
      cHeaderPaths: new Set(),
      hasForeignInclude: false,
      included: [],
      cnxDirectives: [],
      positions: new Map<string, { line: number; column: number }>(),
    };

    // The directives this pass reads: an include it does not read has no
    // kind recorded, so it is no directive of this result's
    const directives: string[] = [];
    for (const located of sites) {
      const includeInfo = IncludeDirectiveText.split(located.text);
      if (includeInfo !== null && !reads(includeInfo)) continue;
      directives.push(located.text);
      if (includeInfo !== null) {
        const key = IncludeDirectiveText.join(includeInfo);
        if (!result.positions.has(key)) {
          result.positions.set(key, {
            line: located.line,
            column: located.column,
          });
        }
        this._processInclude(includeInfo, result);
      }
    }

    // After every directive is resolved, so each `.cnx` include's header is
    // known
    for (const directive of directives) {
      IncludeResolver._sortDirective(directive, result);
    }
    return result;
  }

  /**
   * File one resolved directive as a cnx include or a C header's. Issue
   * #1467 review: one predicate for "is this a cnx include?" -- a substring
   * test disagreed with the resolver. #1444: and that predicate is the kind
   * `resolve` recorded.
   */
  private static _sortDirective(
    directive: string,
    result: IResolvedIncludes,
  ): void {
    if (IncludeRewriter.namesCnx(directive, result.kinds)) {
      result.cnxDirectives.push(directive);
      return;
    }
    result.cHeaderIncludes.push(directive);
    const include = IncludeDirectiveText.split(directive);
    if (include === null) return;
    result.cHeaderSpecs.push(IncludeDirectiveText.specOf(include));
    // Keyed as `_processInclude` keys it, so `#include<x.h>` and
    // `#  include <x.h>` name the header `#include <x.h>` does (review of
    // #2745). It is already absolute.
    const path = result.resolutions.get(IncludeDirectiveText.join(include));
    if (path !== null && path !== undefined) result.cHeaderPaths.add(path);
  }

  /**
   * #1844: how a resolved file spells its includes, in a run whose generated
   * headers take `headerExtension`. Kept apart from `resolve` because 1.1
   * learns the extension only after judging every header the run reaches,
   * and a `.cnx` include's spelling names a generated header.
   *
   * @param headerIncludePathFor Issue #1467: where the generated header for a
   *   `.cnx` is reachable, relative to the header output root. Null when the
   *   caller does not know (no PathResolver yet) or the header lands outside
   *   that root; the author's spelling is kept then, with its extension
   *   swapped, which is what every caller did before.
   * @param writer #2272/#1473: where the generated file carrying these
   *   includes is written, and where each `.cnx`'s header is. A quoted include
   *   found beside the `.cnx` that wrote it is spelled relative to that
   *   generated file, so it compiles with no `-I` and does not depend on which
   *   entry pulled the file in. Null when the caller does not know.
   */
  static spell(
    resolved: IResolvedIncludes,
    headerExtension: THeaderExtension,
    headerIncludePathFor: ((cnxPath: string) => string | null) | null,
    writer: IIncludeWriter | null = null,
  ): IIncludeSpelling {
    const spelling: IIncludeSpelling = {
      headerIncludeDirectives: new Map<string, string>(),
      includeRewrites: new Map<string, string>(),
      writerRelativeIncludes: new Map<string, string>(),
      cHeaderIncludes: [],
      userIncludes: [],
    };
    for (const include of resolved.included) {
      const { absolutePath, includeInfo, besideWriter } = include;
      if (!include.isCnx) {
        // Issue #497: the directive for this header. #1746: a quoted header
        // found beside the `.cnx` is named from where the generated file is
        // written, as a `.cnx`'s header is (#2272), so it needs no `-I`
        let path = includeInfo.path;
        if (besideWriter && writer !== null) {
          path = IncludePath.relative(writer.directory, absolutePath);
          spelling.includeRewrites.set(includeInfo.path, path);
        }
        spelling.headerIncludeDirectives.set(
          absolutePath,
          IncludeDirectiveText.join({ path, isLocal: includeInfo.isLocal }),
        );
        if (besideWriter) {
          spelling.writerRelativeIncludes.set(absolutePath, absolutePath);
        }
        continue;
      }
      // Issue #854: Track header directive for cnx includes so their types
      // can be mapped by ExternalTypeHeaderBuilder, preventing duplicate
      // forward declarations (MISRA Rule 5.6)
      // Issue #1467: ask the owner where the header is reachable. The
      // extension swap below is the fallback for a caller with no resolver
      // and for a header outside the output root -- not a second answer.
      let writerHeader: string | null = null;
      let reachable: string | null;
      if (besideWriter && writer !== null) {
        writerHeader = writer.headerPathFor(absolutePath);
        reachable = IncludePath.relative(writer.directory, writerHeader);
      } else {
        reachable = headerIncludePathFor?.(absolutePath) ?? null;
      }
      const headerPath =
        reachable ??
        CnxSourcePath.withExtension(includeInfo.path, headerExtension);
      spelling.headerIncludeDirectives.set(
        absolutePath,
        IncludeDirectiveText.join({
          path: headerPath,
          isLocal: includeInfo.isLocal,
        }),
      );
      spelling.includeRewrites.set(includeInfo.path, headerPath);
      // #1725: an output-root path is valid from every file. A spelling
      // relative to the writer is not, so another includer must spell the
      // header it names relative to itself: the header written for the `.cnx`
      // (#2272), or the one generated beside it when no writer is known.
      if (writerHeader !== null) {
        spelling.writerRelativeIncludes.set(absolutePath, writerHeader);
      } else if (reachable === null && besideWriter) {
        spelling.writerRelativeIncludes.set(
          absolutePath,
          CnxSourcePath.withExtension(absolutePath, headerExtension),
        );
      }
    }
    for (const directive of resolved.cHeaderIncludes) {
      spelling.cHeaderIncludes.push(
        IncludeRewriter.rewrite(
          directive,
          resolved.kinds,
          spelling.includeRewrites,
          headerExtension,
        ),
      );
    }
    for (const directive of resolved.cnxDirectives) {
      spelling.userIncludes.push(
        IncludeRewriter.rewrite(
          directive,
          resolved.kinds,
          spelling.includeRewrites,
          headerExtension,
        ),
      );
    }
    return spelling;
  }

  /**
   * Process a single include directive
   */
  private _processInclude(
    includeInfo: { path: string; isLocal: boolean },
    result: IResolvedIncludes,
  ): void {
    const directive = IncludeDirectiveText.join(includeInfo);
    const decision = IncludeResolver._namesCnx(includeInfo)
      ? this._cnxDecision(directive, includeInfo)
      : null;
    const resolved =
      decision === null
        ? this._resolveSpelling(includeInfo)
        : decision.resolved;
    // The absolute path, which is how every later pass names the file: an
    // angle include found along a relative search path resolves to a
    // relative one.
    result.resolutions.set(
      directive,
      resolved === null ? null : resolve(resolved),
    );
    result.kinds.set(
      directive,
      FileDiscovery.classifyFile(includeInfo.path).type,
    );
    const alternative = this._cnxAlternativeOf(includeInfo);
    if (alternative !== null) {
      result.cnxAlternatives.set(directive, alternative);
    }

    if (!resolved) {
      IncludeResolver._handleUnresolvedInclude(includeInfo, result);
      return;
    }

    this._handleResolvedInclude(resolved, includeInfo, result, decision);
  }

  /**
   * #2745: a `.cnx` include as it was decided for this file, else decided
   * now: where its spelling resolves, and the file found there. Decided once,
   * so a file system that answers differently later changes nothing.
   */
  private _cnxDecision(
    directive: string,
    includeInfo: { path: string; isLocal: boolean },
  ): ICnxIncludeDecision {
    const known = this.decided.get(directive);
    if (known !== undefined) return known;
    const resolved = this._resolveSpelling(includeInfo);
    const decision = {
      resolved,
      file:
        resolved === null
          ? null
          : FileDiscovery.discoverFile(resolved, this.fs),
    };
    this.decided.set(directive, decision);
    return decision;
  }

  /** Whether an include's spelling names cnx source, the kind `kinds` records */
  private static _namesCnx(includeInfo: {
    path: string;
    isLocal: boolean;
  }): boolean {
    return FileDiscovery.classifyFile(includeInfo.path).type === EFileType.Cnx;
  }

  /** Where an include resolves from this file, by the one rule (#1672). */
  private _resolveSpelling(includeInfo: {
    path: string;
    isLocal: boolean;
  }): string | null {
    return IncludeDiscovery.resolveSpelling(
      includeInfo,
      this.quotedIncludeDirectory,
      this.searchPaths,
      this.fs,
      this.written,
    );
  }

  /**
   * For an include of a header ADR-010 admits, the cnx source spelling
   * when the same form of include would find it -- E0504's question, which
   * 2.1 reads rather than asks (#1672).
   */
  private _cnxAlternativeOf(includeInfo: {
    path: string;
    isLocal: boolean;
  }): string | null {
    if (!ADMITTED_HEADER.test(includeInfo.path)) return null;
    const spelling = includeInfo.path.replace(ADMITTED_HEADER, ".cnx");
    const found = this._resolveSpelling({
      path: spelling,
      isLocal: includeInfo.isLocal,
    });
    return found === null ? null : spelling;
  }

  /**
   * Handle a resolved include path
   */
  private _handleResolvedInclude(
    resolved: string,
    includeInfo: { path: string; isLocal: boolean },
    result: IResolvedIncludes,
    decision: ICnxIncludeDecision | null,
  ): void {
    const absolutePath = resolve(resolved);

    // Deduplicate by absolute path
    if (this.resolvedPaths.has(absolutePath)) {
      return;
    }
    this.resolvedPaths.add(absolutePath);

    const file = this._fileAt(resolved, absolutePath, decision);
    if (!file) return;

    this._categorizeFile(file, absolutePath, includeInfo, result);
  }

  /**
   * The file an include resolved to: a `.cnx` one as it was decided, and a
   * header the run writes is one before a file is there (#2745)
   */
  private _fileAt(
    resolved: string,
    absolutePath: string,
    decision: ICnxIncludeDecision | null,
  ): IDiscoveredFile | null {
    if (decision !== null) return decision.file;
    return this.written.has(absolutePath)
      ? FileDiscovery.classifyFile(absolutePath)
      : FileDiscovery.discoverFile(resolved, this.fs);
  }

  /**
   * Categorize a discovered file into headers or cnx includes
   */
  private _categorizeFile(
    file: IDiscoveredFile,
    absolutePath: string,
    includeInfo: { path: string; isLocal: boolean },
    result: IResolvedIncludes,
  ): void {
    if (file.type === EFileType.CHeader || file.type === EFileType.CppHeader) {
      result.headers.push(file);
      result.hasForeignInclude = true;
      result.included.push({
        absolutePath,
        includeInfo,
        isCnx: false,
        besideWriter: this._resolvedBesideWriter(includeInfo, absolutePath),
      });
      return;
    }

    if (file.type === EFileType.Cnx) {
      result.cnxIncludes.push(file);
      result.included.push({
        absolutePath,
        includeInfo,
        isCnx: true,
        besideWriter: this._resolvedBesideWriter(includeInfo, absolutePath),
      });
    }
  }

  /**
   * #1725: is this a quoted include whose spelling is relative to the file
   * that wrote it -- found beside that file, not along the search path?
   */
  private _resolvedBesideWriter(
    includeInfo: { path: string; isLocal: boolean },
    absolutePath: string,
  ): boolean {
    return (
      includeInfo.isLocal &&
      resolve(this.quotedIncludeDirectory, includeInfo.path) === absolutePath
    );
  }

  /**
   * Handle an unresolved include: it still supplies names at compile time
   */
  private static _handleUnresolvedInclude(
    includeInfo: { path: string; isLocal: boolean },
    result: IResolvedIncludes,
  ): void {
    // An include that resolved to nothing still supplies names at compile
    // time -- unless it names cnx source, which is not a C or C++ header
    // (ADR-030) whether it is found or not. #1435 made reaching a header
    // transitive, so counting a missing `.cnx` switched E0426 off for every
    // file that reached this one.
    if (!IncludeResolver._namesCnx(includeInfo)) {
      result.hasForeignInclude = true;
    }
    // Whether it is missing is not 1.1's to say: a cnx source is searched
    // where ADR-010 says and is E0506 in 2.1, and a header may be on the
    // target compiler's own path, which 1.2 asks (E0972).
  }

  /**
   * Check if a resolved include is a header file to process.
   */
  private static isProcessableHeader(file: IDiscoveredFile | null): boolean {
    return (
      file !== null &&
      (file.type === EFileType.CHeader || file.type === EFileType.CppHeader)
    );
  }

  /**
   * Read header content, returning null if not readable.
   */
  private static readHeaderContent(
    file: IDiscoveredFile,
    fs: IFileSystem,
    warnings: string[],
  ): string | null {
    try {
      return fs.readFile(file.path);
    } catch {
      warnings.push(`Could not read header ${file.path}`);
      return null;
    }
  }

  /**
   * Issue #592: Recursively resolve all headers from a set of root headers.
   *
   * This method handles the recursive include graph traversal that was
   * previously in Transpiler.doCollectHeaderSymbols(). It:
   * - Discovers all nested #include directives
   * - Tracks visited paths to avoid cycles
   * - Returns headers in dependency order (dependencies first)
   * - Skips headers the transpiler generated (they carry its banner)
   *
   * #1723: each root is searched along its own path, and every header it
   * reaches inherits that path -- the one discovery built for the `.cnx` file
   * that included the root, discovered tiers and all. A single list of
   * `--include` directories for every header lost a libdeps header's include
   * of a sibling library, which a compiler with PlatformIO's -I path finds.
   *
   * @param roots - The headers to resolve from, each with its search path
   * @param options - Optional configuration
   * @returns All headers (root + nested) in dependency order, and the search
   *   path each was resolved along -- the -I list its preprocessing must use
   */
  static resolveHeadersTransitively(
    roots: ReadonlyArray<IHeaderRoot>,
    options: {
      /** Callback for debug logging */
      onDebug?: (message: string) => void;
      /** File system abstraction: the port the host injected */
      fs: IFileSystem;
      /** #2504: each macro that names a file, for `#include NAME` */
      macroIncludes?: ReadonlyMap<
        string,
        readonly { path: string; isLocal: boolean }[]
      >;
      /**
       * #2745: each header the run writes, by absolute path. An include of one
       * resolves to it whether or not a file is there, and the walk reads
       * none: the run decides what it holds.
       */
      written?: ReadonlySet<string>;
    },
  ): IHeaderWalk {
    const fs = options.fs;
    const written = options.written ?? new Set<string>();
    const isFile = IncludeDiscovery.includable(fs, written);
    const texts = new Map<string, string>();
    const directivesByHeader = new Map<string, IHeaderDirectives>();
    const includingWritten = new Set<string>();
    const visited = new Set<string>();
    const warnings: string[] = [];
    const depGraph = new DependencyGraph();
    const fileByPath = new Map<string, IDiscoveredFile>();
    const searchPathsByHeader = new Map<string, readonly string[]>();
    const edges = new Map<string, string[]>();
    const generated: string[] = [];
    let includesUnresolved = false;

    /**
     * What one include of a header leads to. The walk notes that one was
     * found nowhere, marks the includer of a header the run writes, and follows
     * an include of any other C or C++ header to that header.
     */
    const followInclude = (
      includer: {
        file: IDiscoveredFile;
        absolutePath: string;
        included: string[];
      },
      root: IHeaderRoot,
      includeInfo: { path: string; isLocal: boolean },
      resolved: string | null,
    ): void => {
      const spelled = includeInfo.isLocal
        ? `"${includeInfo.path}"`
        : `<${includeInfo.path}>`;
      options.onDebug?.(`  #include ${spelled} → ${resolved ?? "NOT FOUND"}`);

      if (resolved !== null && written.has(resolve(resolved))) {
        includingWritten.add(includer.file.path);
        return;
      }
      if (!resolved) {
        // Owner decision 1 (2026-12-14): an include a header makes that is
        // found nowhere is ignored -- the compiler reads it as an empty file
        // in 1.2 -- so the walk says nothing of it. #985: it only notes that
        // the compiler must read the unit whole, where its own path may hold it
        includesUnresolved = true;
        return;
      }

      const includedFile = FileDiscovery.discoverFile(resolved, fs);
      if (!IncludeResolver.isProcessableHeader(includedFile)) return;

      const includedPath = resolve(includedFile!.path);
      depGraph.addDependency(includer.absolutePath, includedPath);
      includer.included.push(includedFile!.path);

      options.onDebug?.(`    → Recursively processing ${includedFile!.path}`);
      processHeader(includedFile!, root);
    };

    const processHeader = (file: IDiscoveredFile, root: IHeaderRoot): void => {
      const rootSearchPaths = root.searchPaths;
      const absolutePath = resolve(file.path);

      if (visited.has(absolutePath)) return;
      visited.add(absolutePath);
      // A `.cnx` file's own include of a header the run writes: the run
      // decides what it holds, so whatever is at its path is not read
      if (written.has(absolutePath)) return;

      const content = IncludeResolver.readHeaderContent(file, fs, warnings);
      if (!content) return;
      // #1435: the marker is the only thing that identifies a generated
      // header, so it is asked of the one detector rather than spelled again
      // here. #985: the unit read whole opens such a header all the same, so
      // the walk says which headers are the run's own output.
      if (CnxMarkerDetector.isCnxGenerated(content)) {
        options.onDebug?.(`Skipping cnx generated header: ${file.path}`);
        generated.push(absolutePath);
        return;
      }

      depGraph.addFile(absolutePath);
      fileByPath.set(absolutePath, file);
      searchPathsByHeader.set(file.path, rootSearchPaths);
      texts.set(file.path, content);
      const included: string[] = [];
      edges.set(file.path, included);
      const includer = { file, absolutePath, included };

      const directives = DirectiveLines.of(content);
      const named = DirectiveLines.includes(directives);
      const includes = [
        ...named,
        ...MacroIncludes.directivesOf(
          directives,
          options.macroIncludes ?? new Map(),
        ),
      ];
      const sites: IHeaderIncludeSite[] = [];
      directivesByHeader.set(file.path, { directives, includes: sites });

      options.onDebug?.(`Processing includes in ${file.path}:`);
      options.onDebug?.(`  Search paths: ${rootSearchPaths.join(", ")}`);

      for (const [index, includeInfo] of includes.entries()) {
        const resolved = IncludeDiscovery.resolveInclude(
          includeInfo.path,
          IncludeDiscovery.headerSearchPaths(
            includeInfo,
            dirname(absolutePath),
            rootSearchPaths,
          ),
          isFile,
        );
        if (index < named.length) {
          sites.push({
            directive: named[index].directive,
            path: includeInfo.path,
            isLocal: includeInfo.isLocal,
            // Absolute, which is how every later pass names the file: one
            // found along a relative search path resolves to a relative one
            // (review of #2745)
            target: resolved === null ? null : resolve(resolved),
          });
        }
        followInclude(includer, root, includeInfo, resolved);
      }
    };

    for (const root of roots) {
      processHeader(root.file, root);
    }

    const sortedPaths = depGraph.getSortedFiles();
    warnings.push(...depGraph.getWarnings());

    const sortedHeaders: IDiscoveredFile[] = [];
    for (const path of sortedPaths) {
      const file = fileByPath.get(path);
      if (file) {
        sortedHeaders.push(file);
      }
    }

    return {
      headers: sortedHeaders,
      searchPaths: searchPathsByHeader,
      edges,
      generated,
      includesUnresolved,
      texts,
      directives: directivesByHeader,
      includingWritten,
      warnings,
    };
  }

  /**
   * Build search paths from a source file location
   *
   * Consolidates the search path building logic used by the unified
   * transpile() entry point.
   *
   * Search order (highest to lowest priority):
   * 1. Source file's directory (for relative includes)
   * 2. Additional include directories (e.g., from --include flag, and the
   *    tiers `IncludeDiscovery.discoverIncludePaths` found)
   * 3. Config include directories
   *
   * #2165: this walked to the project root a second time and appended its
   * `include/`, `src/` and `lib/`, which the discovered tiers already carry
   * from the same walk; the dedupe dropped every one. The project tier is
   * `discoverIncludePaths`' alone.
   *
   * @param sourceDir - Directory containing the source file
   * @param includeDirs - Include directories from config
   * @param additionalIncludeDirs - Extra include directories (e.g., from API options)
   * @returns Array of search paths in priority order
   */
  static buildSearchPaths(
    sourceDir: string,
    includeDirs: readonly string[],
    additionalIncludeDirs: readonly string[],
  ): string[] {
    // Remove duplicates while preserving order
    return Array.from(
      new Set([sourceDir, ...additionalIncludeDirs, ...includeDirs]),
    );
  }
}

export default IncludeResolver;
