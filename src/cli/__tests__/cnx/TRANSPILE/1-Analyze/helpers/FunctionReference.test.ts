/**
 * `FunctionReference` through a real declared and resolved program: which
 * function each call of a chain reaches (#2473 review), and which one a name
 * is without a call. Both ask what the name binds to (ADR-057), so a variable
 * that shares a function's name is never taken for it.
 */
import { describe, it, expect } from "vitest";
import FunctionReference from "../../../../../../cnx/TRANSPILE/1-Analyze/helpers/FunctionReference";
import DeclarationParts from "../../../../../../cnx/utils/DeclarationParts";
import ExpressionNodes from "../../../../../../cnx/utils/ExpressionNodes";
import invariant from "../../../../../../cnx/utils/invariant";
import HeaderParser from "../../../../../../cnx/PARSE/2-Parse/HeaderParser";
import CResolver from "../../../../../../cnx/PARSE/3-Declare/c/index";
import SymbolTable from "../../../../../../cnx/PARSE/3-Declare/SymbolTable";
import type IAnalysisContext from "../../../../../../cnx/TRANSPILE/1-Analyze/types/IAnalysisContext";
import type IProgramSyntax from "../../../../../../cnx/types/syntax/IProgramSyntax";
import type TExpression from "../../../../../../cnx/types/syntax/TExpression";
import type TExpressionOf from "../../../../../../cnx/types/syntax/TExpressionOf";
import testAnalysisContextFor from "../testAnalysisContextFor";

/** A C header, resolved as Stage 2 does */
function header(source: string): SymbolTable {
  const table = new SymbolTable();
  const tree = HeaderParser.parseC(source).syntax;
  table.addCSymbols(CResolver.resolve(tree!, "api.h", table).symbols);
  return table;
}

/** The expressions of the function `name`, a scope's or a file's own */
function expressionsIn(
  syntax: IProgramSyntax,
  name: string,
): readonly TExpression[] {
  const member = syntax.members.find(
    ({ declaration }) =>
      declaration.kind === "function" && declaration.name === name,
  );
  invariant(member !== undefined, `the source declares '${name}'`);
  return DeclarationParts.of(member.declaration).flatMap(ExpressionNodes.of);
}

/** The first call chain the function `name` writes, as `callsIn` answers it */
function callsWrittenIn(
  { syntax, context }: { syntax: IProgramSyntax; context: IAnalysisContext },
  name: string,
) {
  const chain = expressionsIn(syntax, name).find(
    (node): node is TExpressionOf<"postfix"> => node.kind === "postfix",
  );
  invariant(chain !== undefined, `'${name}' writes a call`);
  return FunctionReference.callsIn(chain, context).map((call) => ({
    callAt: call.callAt,
    callee: call.callee?.fullyQualifiedCName ?? null,
    calledAs: call.calledAs,
    cCallee: call.cCallee?.name ?? null,
  }));
}

describe("FunctionReference.callsIn (#2473)", () => {
  const program = testAnalysisContextFor(
    `
u32 bump(mut u32 n) {
    n <- n + 1;
    return n;
}

struct Ops {
    bump op;
}

Ops make() {
    Ops o <- { op: bump };
    return o;
}

void named(mut u32 v) { bump(v); }
void throughValue(Ops o, mut u32 v) { o.op(v); }
void chained(mut u32 v) { make().op(v); }
void inBrackets() { (make)(); }
void ofC(mut u32 v) { c_fill(v); }
`,
    {
      cppMode: false,
      symbolTable: header("#include <stdint.h>\nvoid c_fill(uint32_t* p);"),
    },
  );

  it("names a named call by the function it names", () => {
    expect(callsWrittenIn(program, "named")).toEqual([
      { callAt: 0, callee: "bump", calledAs: "bump", cCallee: null },
    ]);
  });

  it("names a call through a value by the chain as written", () => {
    expect(callsWrittenIn(program, "throughValue")).toEqual([
      { callAt: 1, callee: "bump", calledAs: "o.op", cCallee: null },
    ]);
  });

  it("gives each call of a chain its own callee", () => {
    expect(callsWrittenIn(program, "chained")).toEqual([
      { callAt: 0, callee: "make", calledAs: "make", cCallee: null },
      { callAt: 2, callee: "bump", calledAs: "make().op", cCallee: null },
    ]);
  });

  it("reaches a function named in brackets", () => {
    expect(callsWrittenIn(program, "inBrackets")).toEqual([
      { callAt: 0, callee: "make", calledAs: "(make)", cCallee: null },
    ]);
  });

  it("gives a C function no cnx callee, and its C callee", () => {
    expect(callsWrittenIn(program, "ofC")).toEqual([
      { callAt: 0, callee: null, calledAs: "c_fill", cCallee: "c_fill" },
    ]);
  });
});

describe("FunctionReference: a name shared with a function (ADR-057)", () => {
  const program = testAnalysisContextFor(
    `
u32 tick() { return 1; }
u32 other(u32 n) { return n; }

struct Ops {
    tick op;
    other pass;
}

void take(tick handler) { }

void globalNamed() { take(tick); }
void scopeNamed() { take(S.tick); }
void globalScopeNamed() { take(global.S.tick); }
void localNamed() { u32 tick <- 3; other(tick); }
void called() { other(tick()); }
void bracketed() { take((tick)); }

void callsParameter(other tick) { tick(2); }

scope S {
    public u32 tick() { return 2; }
    u32 other() { return 3; }

    void bareInScope() { global.take(tick); }
    void ownInScope() { global.take(this.tick); }
    void globalInScope() { global.take(global.tick); }
    void parameterInScope(global.tick tick) { global.take(tick); }

    void callsBare() { tick(); }
    void callsGlobal() { global.tick(); }
    void callsField(Ops ops) { ops.pass(4); }
}
`,
    { cppMode: false },
  );

  /** The one argument the call in the function `name` is given */
  const argumentIn = (name: string): TExpression => {
    const call = expressionsIn(program.syntax, name)
      .flatMap((node) => (node.kind === "postfix" ? node.ops : []))
      .find((op) => op.kind === "call");
    invariant(call?.kind === "call", `'${name}' writes a call`);
    return call.arguments[0];
  };

  // Each function hands `tick` over in one spelling, or writes a value that
  // is not a function named
  it.each([
    ["the file's, bare at file scope", "globalNamed", "tick"],
    ["a scope's, through the scope", "scopeNamed", "S__tick"],
    ["a scope's, through `global.` too", "globalScopeNamed", "S__tick"],
    ["the enclosing scope's own, bare", "bareInScope", "S__tick"],
    ["the enclosing scope's own, by `this.`", "ownInScope", "S__tick"],
    ["the file's, by `global.` in a scope", "globalInScope", "tick"],
    ["none: a parameter has the name", "parameterInScope", null],
    ["none: a local has the name", "localNamed", null],
    ["none: a call of it", "called", null],
    ["none: brackets, whose node inside names it", "bracketed", null],
  ])("ofValue names %s", (_which, name, cName) => {
    const named = FunctionReference.ofValue(argumentIn(name), program.context);
    expect(named?.fullyQualifiedCName ?? null).toBe(cName);
  });

  it.each([
    ["the enclosing scope's own, bare", "callsBare", "S__tick", "tick"],
    ["the file's, by `global.`", "callsGlobal", "tick", "tick"],
    ["a parameter's type, not the function", "callsParameter", "other", "tick"],
    ["a field's type, not the scope's own", "callsField", "other", "ops.pass"],
  ])("callsIn reaches %s", (_which, name, callee, calledAs) => {
    expect(callsWrittenIn(program, name)).toMatchObject([{ callee, calledAs }]);
  });
});
