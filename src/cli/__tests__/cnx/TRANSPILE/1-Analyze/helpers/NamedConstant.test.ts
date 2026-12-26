/**
 * Which name a header declares is a member of its enum: the one kind of
 * declaration a cnx enum's own member of that name comes before (ADR-017).
 */
import { describe, it, expect } from "vitest";
import HeaderParser from "../../../../../../cnx/PARSE/2-Parse/HeaderParser";
import SymbolTable from "../../../../../../cnx/PARSE/3-Declare/SymbolTable";
import CResolver from "../../../../../../cnx/PARSE/3-Declare/c/index";
import NamedConstant from "../../../../../../cnx/TRANSPILE/1-Analyze/helpers/NamedConstant";
import testAnalysisContextFor from "../testAnalysisContextFor";

const HEADER = `
typedef enum { ready, busy } state_t;
enum { off = 9 };
enum named { waiting };
extern state_t current;
extern __typeof__(1) unread;
int poll(void);
`;

const table = new SymbolTable();
table.addCSymbols(
  CResolver.resolve(HeaderParser.parseC(HEADER).syntax!, "states.h", table)
    .symbols,
);

const context = testAnalysisContextFor("u32 ready_count <- 0;", {
  cppMode: false,
  symbolTable: table,
  macros: { waiting: { kind: "character" } },
}).context;

describe("NamedConstant.isHeaderEnumMember", () => {
  it.each([
    ["a typedef'd enum's member", "busy", true],
    ["an unnamed enum's member", "off", true],
    ["a variable of the enum's type", "current", false],
    ["a variable of a type cnx does not read", "unread", false],
    ["a function", "poll", false],
    ["an enum's tag", "named", false],
    ["a member a macro replaces", "waiting", false],
  ])("%s", (_what, name, expected) => {
    expect(
      NamedConstant.isHeaderEnumMember({ kind: "foreign", name }, context),
    ).toBe(expected);
  });

  it("is false for a name nothing declares", () => {
    expect(NamedConstant.isHeaderEnumMember(null, context)).toBe(false);
  });
});
