/**
 * When a generated lexer or parser builds its tables.
 *
 * ANTLR's TypeScript target writes the tables as the value of a static field, so
 * they are built when the module loads, whether or not the program makes that
 * lexer or parser. The CLI loads six, and a run that reads no header uses two.
 *
 * So each `antlr` script in `package.json` hands the files it generated to this,
 * which rewrites the field as a getter, in the form ANTLR gives `_ATN`, from
 * which the tables are built. ANTLR has no option for it, and a template of our
 * own would be a copy of its whole TypeScript template, which would silently
 * stay behind when ANTLR changes. An edit of one field cannot: it stops the
 * generation when the field is not there. CI generates the files again and
 * compares them (`Verify Clean`), so the committed ones are always edited.
 */
class ParserTables {
  /** The field, exactly as ANTLR 4.13 writes it: its value, then the class that has it */
  private static readonly FIELD =
    / {4}private static readonly decisionsToDFA = ((\w+)\._ATN\.decisionToState\.map\(.*\));/g;

  /**
   * `source`, the text of the generated `file`, with its tables built by the
   * first lexer or parser made and shared by the rest. Fails unless it holds the
   * field once.
   */
  static onFirstUse(source: string, file: string): string {
    const fields = [...source.matchAll(ParserTables.FIELD)];
    if (fields.length !== 1) {
      throw new Error(
        `${file}: ${fields.length} decisionsToDFA fields as ANTLR 4.13 writes them, not one. ` +
          "Another version of ANTLR may write its tables another way: see scripts/parser-tables/ParserTables.ts.",
      );
    }
    const [[field, tables, owner]] = fields;
    const newline = source.includes("\r\n") ? "\r\n" : "\n";
    const getter = [
      "    // Written by scripts/parser-tables.ts. ANTLR builds these when the module loads.",
      "    private static __decisionsToDFA: antlr.DFA[];",
      "    private static get decisionsToDFA(): antlr.DFA[] {",
      `        if (!${owner}.__decisionsToDFA) {`,
      `            ${owner}.__decisionsToDFA = ${tables};`,
      "        }",
      "",
      `        return ${owner}.__decisionsToDFA;`,
      "    }",
    ].join(newline);
    return source.replace(field, () => getter);
  }
}

export default ParserTables;
