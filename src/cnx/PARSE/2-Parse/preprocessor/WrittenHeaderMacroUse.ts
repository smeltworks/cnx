import DirectiveLines from "../../../utils/DirectiveLines";
import WrittenHeaderText from "./WrittenHeaderText";
import type IDirectiveLine from "../../../types/IDirectiveLine";
import type IHeaderDirectives from "../../1-Discover/types/IHeaderDirectives";

/** The directives whose condition decides which lines a compile reads */
const CONDITIONS: ReadonlySet<string> = new Set([
  "if",
  "ifdef",
  "ifndef",
  "elif",
  "elifdef",
  "elifndef",
]);

const IDENTIFIER = /[A-Za-z_]\w*/g;

/**
 * #2745: 1.2 reads a header that includes one the run writes without that
 * header, so a condition naming one of its macros is decided as if the macro
 * were not defined. The build compiles with the header there, so it may not
 * read the same lines; each such condition is named.
 *
 * A use outside a condition reads alike either way. A header cnx writes
 * defines two kinds of macro: its include guard, and ADR-004's register
 * bindings, each an lvalue that only a function body or an initializer
 * reads. Neither changes a declaration 1.2 reads.
 */
class WrittenHeaderMacroUse {
  /**
   * One warning per condition of an includer that names a macro a header it
   * reaches defines, the run writing that header with `written`'s text
   */
  static warnings(
    spelledIncluders: ReadonlyMap<string, IHeaderDirectives>,
    spelledWritten: ReadonlyMap<string, string>,
  ): string[] {
    // Each header by the one name the blanking uses (review of #2745)
    const includers = WrittenHeaderMacroUse._byFile(spelledIncluders);
    const written = WrittenHeaderMacroUse._byFile(spelledWritten);
    const warnings: string[] = [];
    for (const [path, header] of includers) {
      const definers = WrittenHeaderMacroUse._definers(
        WrittenHeaderMacroUse._reached(path, includers, written),
        written,
      );
      for (const directive of header.directives) {
        for (const [macro, definer] of WrittenHeaderMacroUse._named(
          directive,
          definers,
        )) {
          warnings.push(
            `${path}:${directive.line}: #${directive.name} reads ${macro}, which ${definer} defines. That header is written by this run, so cnx reads ${path} without it, as if ${macro} were not defined`,
          );
        }
      }
    }
    return warnings;
  }

  /** `facts` keyed by `WrittenHeaderText.fileOf` */
  private static _byFile<T>(
    facts: ReadonlyMap<string, T>,
  ): ReadonlyMap<string, T> {
    return new Map(
      [...facts].map(([path, fact]) => [WrittenHeaderText.fileOf(path), fact]),
    );
  }

  /** The headers the run writes that `path`'s includes reach, at any depth */
  private static _reached(
    path: string,
    includers: ReadonlyMap<string, IHeaderDirectives>,
    written: ReadonlyMap<string, string>,
  ): string[] {
    const reached: string[] = [];
    const seen = new Set([path]);
    const pending = [path];
    for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
      for (const site of includers.get(next)?.includes ?? []) {
        const target = site.target;
        if (target === null || seen.has(target)) continue;
        seen.add(target);
        if (written.has(target)) reached.push(target);
        else pending.push(target);
      }
    }
    return reached;
  }

  /** Each macro `headers` define, and a header of them that defines it */
  private static _definers(
    headers: readonly string[],
    written: ReadonlyMap<string, string>,
  ): ReadonlyMap<string, string> {
    const definers = new Map<string, string>();
    for (const header of headers) {
      for (const directive of DirectiveLines.of(written.get(header) ?? "")) {
        const macro =
          directive.name === "define"
            ? new RegExp(IDENTIFIER.source).exec(directive.rest)?.[0]
            : undefined;
        if (macro !== undefined) definers.set(macro, header);
      }
    }
    return definers;
  }

  /** Each macro of `definers` that `directive`'s condition names, once */
  private static _named(
    directive: IDirectiveLine,
    definers: ReadonlyMap<string, string>,
  ): ReadonlyMap<string, string> {
    const named = new Map<string, string>();
    if (!CONDITIONS.has(directive.name)) return named;
    for (const match of directive.rest.matchAll(IDENTIFIER)) {
      const definer = definers.get(match[0]);
      if (definer !== undefined) named.set(match[0], definer);
    }
    return named;
  }
}

export default WrittenHeaderMacroUse;
