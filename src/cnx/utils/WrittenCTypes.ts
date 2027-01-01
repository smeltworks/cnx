import ForeignTypeFacts from "./ForeignTypeFacts";

/**
 * The type names a file's C spells that a system header declares (#1991):
 * `uint8_t`, `size_t`, `bool`, each a type `ForeignTypeFacts.declaringHeader`
 * names a header for. 2.3 checks them against the C types 2.2 planned the
 * file's headers from, so a spelling changed in 2.3 alone cannot silently
 * drop a header. 2.2 reads them the same way out of a C spelling it plans
 * whole, a header's parameter list that a function cnx writes repeats
 * (ADR-029).
 *
 * Comments, string and character literals, and preprocessor directives are
 * left out: none of them are C types 2.3 writes.
 */
class WrittenCTypes {
  private static readonly WORD = /\b[A-Za-z_]\w*\b/g;

  private static readonly NOT_CODE =
    /\/\*[\s\S]*?\*\/|\/\/.*|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g;

  /** Each type name `code` spells; `true`/`false` spell `bool` */
  static of(code: string): ReadonlySet<string> {
    const found = new Set<string>();
    for (const line of WrittenCTypes.codeLines(code)) {
      for (const match of line.matchAll(WrittenCTypes.WORD)) {
        if (WrittenCTypes.isMemberName(line, match.index)) continue;
        const name =
          match[0] === "true" || match[0] === "false" ? "bool" : match[0];
        if (ForeignTypeFacts.declaringHeader(name)) found.add(name);
      }
    }
    return found;
  }

  /** A word after `.` or `->` is a member name, not a type (ADR-072 ruling 2) */
  private static isMemberName(line: string, start: number): boolean {
    let at = start - 1;
    while (at >= 0 && (line[at] === " " || line[at] === "\t")) at--;
    return line[at] === "." || (line[at] === ">" && line[at - 1] === "-");
  }

  /** The lines of `code` that are C, with comments and literals blanked */
  private static codeLines(code: string): string[] {
    const blanked = code.replaceAll(WrittenCTypes.NOT_CODE, (text) =>
      text.replaceAll(/[^\n]/g, " "),
    );
    const lines: string[] = [];
    let inDirective = false;
    for (const line of blanked.split("\n")) {
      const directive: boolean =
        inDirective || line.trimStart().startsWith("#");
      inDirective = directive && line.trimEnd().endsWith("\\");
      if (!directive) lines.push(line);
    }
    return lines;
  }
}

export default WrittenCTypes;
