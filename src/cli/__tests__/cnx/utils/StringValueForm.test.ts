/**
 * #1498 review: the bytes a value passed as C's `char*` is stored in, which a
 * C `char` array parameter's size is judged against
 */
import { describe, expect, it } from "vitest";
import { ParserRuleContext, ParseTreeWalker } from "antlr4ng";
import { CnxListener } from "../../../../cnx/PARSE/2-Parse/grammar/CnxListener";
import * as Parser from "../../../../cnx/PARSE/2-Parse/grammar/CnxParser";
import HeaderParser from "../../../../cnx/PARSE/2-Parse/HeaderParser";
import CResolver from "../../../../cnx/PARSE/3-Declare/c/index";
import SymbolTable from "../../../../cnx/PARSE/3-Declare/SymbolTable";
import StringValueForm from "../../../../cnx/utils/StringValueForm";
import testAnalysisContextFor from "../TRANSPILE/1-Analyze/testAnalysisContextFor";

/** A real header, parsed and resolved as Stage 2 does, in a fresh table */
function header(source: string): SymbolTable {
  const table = new SymbolTable();
  const tree = HeaderParser.parseC(source).syntax;
  table.addCSymbols(CResolver.resolve(tree!, "api.h", table).symbols);
  return table;
}

/** The bytes `value` is stored in, written as `probe`'s initializer */
function storageOf(value: string, symbolTable?: SymbolTable): number | null {
  const source = [
    "void t(string<7> s, cstring c, string open, u32 n, string<3>[2] pair) {",
    "    char[8] chars;",
    `    u32 probe <- ${value};`,
    "}",
  ].join("\n");
  const { tree, context, nodeOf } = testAnalysisContextFor(source, {
    cppMode: false,
    symbolTable,
  });
  let found: Parser.ExpressionContext | null = null;
  ParseTreeWalker.DEFAULT.walk(
    new (class extends CnxListener {
      override enterVariableDeclaration = (
        ctx: Parser.VariableDeclarationContext,
      ): void => {
        if (ctx.IDENTIFIER().getText() === "probe") found = ctx.expression();
      };
    })(),
    tree,
  );
  expect(found).not.toBeNull();
  return StringValueForm.storageBytes(
    nodeOf(found! as ParserRuleContext),
    { ...context, sourceFile: "test.cnx" },
    () => 2,
  );
}

describe("StringValueForm.storageBytes", () => {
  it.each([
    ["a literal, its characters and its terminator", '"abc"', 4],
    ["a string<N>, its capacity and its terminator", "s", 8],
    ["a parenthesized one, as itself", "(s)", 8],
    ["an element of a string<N> array", "pair[1]", 4],
    ["a concatenation, at what it is built at", 's + "!"', 9],
    ["a substring, at its length", "s[0, 2]", 3],
    ["a char array, its size", "chars", 8],
  ])("counts %s", (_case, value, bytes) => {
    expect(storageOf(value)).toBe(bytes);
  });

  // Null is C's to judge (#2776 review): gcc is silent on a C string
  it.each([
    ["a C string", "c"],
    ["an unsized string", "open"],
    ["a concatenation with a part of unknown length", 'c + "!"'],
  ])("cannot count %s", (_case, value) => {
    expect(storageOf(value)).toBeNull();
  });

  it("counts a header's char array, and leaves one a macro sizes to C", () => {
    const table = header(
      "extern char g_label[8];\nextern char g_named[NAME_LEN];",
    );
    expect(storageOf("global.g_label", table)).toBe(8);
    expect(storageOf("global.g_named", table)).toBeNull();
  });

  it("is no answer for a value that is no string", () => {
    expect(storageOf("n")).toBeNull();
  });
});
