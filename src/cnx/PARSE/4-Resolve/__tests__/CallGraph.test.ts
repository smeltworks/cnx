/**
 * ADR-030: what 1.4 settles of each call to a cnx function, over what 1.3
 * recorded.
 *
 * Each case runs the real 1.3 resolver and builds the real program, so the
 * calls `FunctionCallCollector` records, the binder that says what each callee
 * is and the rule `CallGraph` applies are tested together, as production runs
 * them.
 */
import { beforeEach, describe, expect, it } from "vitest";
import ProgramLowering from "../../2-Parse/ProgramLowering";
import parse from "../../3-Declare/cnx/__tests__/testHelpers";
import CnxResolver from "../../3-Declare/cnx/index";
import SymbolRegistry from "../../3-Declare/SymbolRegistry";
import Program from "../Program";
import type ICallSite from "../../../types/ICallSite";
import type IProgram from "../../../types/IProgram";

let registry = new SymbolRegistry();

beforeEach(() => {
  registry = new SymbolRegistry();
});

/**
 * The program of `sources`, by file name, in the order the run reaches them.
 * No file includes another, so two files meet only as parts of one scope.
 */
function programOf(sources: Record<string, string>): IProgram {
  const names = Object.keys(sources);
  const files = names.map((name) =>
    CnxResolver.resolve(
      ProgramLowering.program(parse(sources[name]), null),
      name,
      registry,
    ),
  );
  return Program.build(files, {
    cppMode: false,
    visibility: { reachOrder: names, cnxIncludesByFile: new Map() },
  });
}

/** Where `text` is written in `source`, as a span starts: its `nth` occurrence */
function at(source: string, text: string, nth = 1) {
  let index = -1;
  for (let found = 0; found < nth; found += 1) {
    index = source.indexOf(text, index + 1);
    expect(index).toBeGreaterThanOrEqual(0);
  }
  const before = source.slice(0, index).split("\n");
  return { line: before.length, column: before[before.length - 1].length };
}

/** A settled call as the tests read it: callee, whether it reaches it, chain */
function read(site: ICallSite | null): string | null {
  if (site === null) return null;
  const facts = [
    site.callee.cnxScopedName,
    site.beforeDefinition ? "before-definition" : "reaches",
  ];
  const chain =
    site.cycle === null
      ? []
      : [`cycle:${site.cycle.map((fn) => fn.cnxScopedName).join(">")}`];
  return [...facts, ...chain].join(" ");
}

describe("CallGraph", () => {
  describe("in one file", () => {
    it("settles a call of a function above it as one that reaches it", () => {
      const source = "void low() { }\nvoid high() { low(); }";
      const program = programOf({ "a.cnx": source });

      expect(read(program.callAt("a.cnx", at(source, "low()", 2)))).toBe(
        "low reaches",
      );
    });

    it("settles a call of a function below it, outside any scope, as before its definition", () => {
      const source = "void high() { low(); }\nvoid low() { }";
      const program = programOf({ "a.cnx": source });

      expect(read(program.callAt("a.cnx", at(source, "low()")))).toBe(
        "low before-definition",
      );
    });

    it.each(["helper()", "this.helper()", "S.helper()", "global.S.helper()"])(
      "settles `%s` of a function below it in its own scope as one that reaches it",
      (call) => {
        const source = `scope S {\n  void run() { ${call}; }\n  void helper() { }\n}`;
        const program = programOf({ "a.cnx": source });

        expect(read(program.callAt("a.cnx", at(source, call)))).toBe(
          "S.helper reaches",
        );
      },
    );

    it("settles a call from another scope, or from the file, of a function below it as before its definition", () => {
      const source = [
        "scope Other { void go() { S.helper(); } }",
        "void file() { S.helper(); }",
        "scope S { void helper() { } }",
      ].join("\n");
      const program = programOf({ "a.cnx": source });

      expect(read(program.callAt("a.cnx", at(source, "S.helper()", 1)))).toBe(
        "S.helper before-definition",
      );
      expect(read(program.callAt("a.cnx", at(source, "S.helper()", 2)))).toBe(
        "S.helper before-definition",
      );
    });

    it("binds a bare call to the scope's function over a global of its name (ADR-057, #2909)", () => {
      const source = [
        "u32 helper() { return 8; }",
        "scope S {",
        "  u32 run() { return helper(); }",
        "  u32 viaGlobal() { return global.helper(); }",
        "  u32 helper() { return 2; }",
        "}",
      ].join("\n");
      const program = programOf({ "a.cnx": source });

      expect(read(program.callAt("a.cnx", at(source, "helper()", 2)))).toBe(
        "S.helper reaches",
      );
      expect(read(program.callAt("a.cnx", at(source, "global.helper()")))).toBe(
        "helper reaches",
      );
    });

    it("settles an initializer's call of a function below it as before its definition: it is read where it stands", () => {
      const source =
        "scope S {\n  u32 held <- make();\n  u32 make() { return 1; }\n}";
      const program = programOf({ "a.cnx": source });

      expect(read(program.callAt("a.cnx", at(source, "make()")))).toBe(
        "S.make before-definition",
      );
    });

    it("has nothing for a call that reaches no cnx function", () => {
      const source = [
        "void take(u32 n) { }",
        "void go(take cb) {",
        "  cb(1);",
        "  nothing();",
        "}",
      ].join("\n");
      const program = programOf({ "a.cnx": source });

      // a parameter of callback type, and a name nothing declares
      expect(program.callAt("a.cnx", at(source, "cb(1)"))).toBeNull();
      expect(program.callAt("a.cnx", at(source, "nothing()"))).toBeNull();
      // where no call is written
      expect(program.callAt("a.cnx", { line: 1, column: 0 })).toBeNull();
      expect(program.callAt("other.cnx", { line: 1, column: 0 })).toBeNull();
    });
  });

  describe("a chain of calls that leads back", () => {
    it("names the function alone for one that calls itself", () => {
      const source = "u32 again(u32 n) { return again(n); }";
      const program = programOf({ "a.cnx": source });

      expect(read(program.callAt("a.cnx", at(source, "again(n)")))).toBe(
        "again reaches cycle:again",
      );
    });

    it("finds a function of a scope that calls itself under a global of its name (#2909)", () => {
      const source =
        "u32 same() { return 1; }\nscope S { u32 same() { return same(); } }";
      const program = programOf({ "a.cnx": source });

      expect(read(program.callAt("a.cnx", at(source, "same()", 3)))).toBe(
        "S.same reaches cycle:S.same",
      );
    });

    it("names the chain from the callee back to the caller, at each call of it", () => {
      const source = [
        "scope S {",
        "  u32 one(u32 n) { return two(n); }",
        "  u32 two(u32 n) { return three(n); }",
        "  u32 three(u32 n) { return one(n); }",
        "}",
      ].join("\n");
      const program = programOf({ "a.cnx": source });

      expect(read(program.callAt("a.cnx", at(source, "two(n)", 1)))).toBe(
        "S.two reaches cycle:S.two>S.three>S.one",
      );
      expect(read(program.callAt("a.cnx", at(source, "three(n)", 1)))).toBe(
        "S.three reaches cycle:S.three>S.one>S.two",
      );
      expect(read(program.callAt("a.cnx", at(source, "one(n)", 1)))).toBe(
        "S.one reaches cycle:S.one>S.two>S.three",
      );
    });

    it("follows a chain out of the scope and through a function of the file", () => {
      const source = [
        "scope S { u32 first(u32 n) { return last(n); } }",
        "u32 between(u32 n) { return S.first(n); }",
        "scope S { u32 last(u32 n) { return between(n); } }",
      ].join("\n");
      const program = programOf({ "a.cnx": source });

      expect(read(program.callAt("a.cnx", at(source, "last(n)", 1)))).toBe(
        "S.last reaches cycle:S.last>between>S.first",
      );
      expect(read(program.callAt("a.cnx", at(source, "S.first(n)")))).toBe(
        "S.first reaches cycle:S.first>S.last>between",
      );
    });

    it("names the shortest chain where two lead back", () => {
      const source = [
        "scope S {",
        "  u32 start(u32 n) { return near(n); }",
        "  u32 near(u32 n) { u32 far <- detour(n); return start(far); }",
        "  u32 detour(u32 n) { return start(n); }",
        "}",
      ].join("\n");
      const program = programOf({ "a.cnx": source });

      expect(read(program.callAt("a.cnx", at(source, "near(n)", 1)))).toBe(
        "S.near reaches cycle:S.near>S.start",
      );
    });

    it("finds none through a call below that leads nowhere back", () => {
      const source = [
        "scope S {",
        "  u32 top(u32 n) { return middle(n); }",
        "  u32 middle(u32 n) { return bottom(n); }",
        "  u32 bottom(u32 n) { return n; }",
        "  u32 also(u32 n) { return bottom(n); }",
        "}",
      ].join("\n");
      const program = programOf({ "a.cnx": source });

      expect(read(program.callAt("a.cnx", at(source, "middle(n)", 1)))).toBe(
        "S.middle reaches",
      );
      expect(read(program.callAt("a.cnx", at(source, "bottom(n)", 1)))).toBe(
        "S.bottom reaches",
      );
      expect(read(program.callAt("a.cnx", at(source, "bottom(n)", 2)))).toBe(
        "S.bottom reaches",
      );
    });

    it("takes a call cnx rejects as one before definition for no link of a chain", () => {
      // `early` calls `late` above its definition, outside any scope: E0422,
      // and the one call `late` makes back is then no recursion
      const source =
        "u32 early(u32 n) { return late(n); }\nu32 late(u32 n) { return early(n); }";
      const program = programOf({ "a.cnx": source });

      expect(read(program.callAt("a.cnx", at(source, "late(n)", 1)))).toBe(
        "late before-definition",
      );
      expect(read(program.callAt("a.cnx", at(source, "early(n)", 1)))).toBe(
        "early reaches",
      );
    });
  });

  describe("across the parts of a scope", () => {
    const home =
      "scope S {\n  u32 start(u32 n) { return ramp(n); }\n}\nu32 file(u32 n) { return S.ramp(n); }";
    const later =
      "scope S {\n  u32 ramp(u32 n) { return n; }\n  u32 back(u32 n) { return start(n); }\n}\nu32 fileLater(u32 n) { return S.start(n); }";

    it("settles the home's call of a later part's function as one that reaches it", () => {
      const program = programOf({ "home.cnx": home, "later.cnx": later });

      expect(read(program.callAt("home.cnx", at(home, "ramp(n)", 1)))).toBe(
        "S.ramp reaches",
      );
    });

    it("settles the later part's call of the home's function as one that reaches it", () => {
      const program = programOf({ "home.cnx": home, "later.cnx": later });

      expect(read(program.callAt("later.cnx", at(later, "start(n)", 1)))).toBe(
        "S.start reaches",
      );
    });

    it("settles a call from the home's file, outside the scope, as before its definition: the later part is below it", () => {
      const program = programOf({ "home.cnx": home, "later.cnx": later });

      expect(read(program.callAt("home.cnx", at(home, "S.ramp(n)")))).toBe(
        "S.ramp before-definition",
      );
      expect(read(program.callAt("later.cnx", at(later, "S.start(n)")))).toBe(
        "S.start reaches",
      );
    });

    it("finds a chain that crosses the parts, at the call each file writes", () => {
      const first = "scope S {\n  u32 tension(u32 n) { return ease(n); }\n}";
      const second =
        "scope S {\n  u32 ease(u32 n) { return trim(n); }\n  u32 trim(u32 n) { return this.tension(n); }\n}";
      const program = programOf({ "first.cnx": first, "second.cnx": second });

      expect(read(program.callAt("first.cnx", at(first, "ease(n)", 1)))).toBe(
        "S.ease reaches cycle:S.ease>S.trim>S.tension",
      );
      expect(
        read(program.callAt("second.cnx", at(second, "this.tension(n)"))),
      ).toBe("S.tension reaches cycle:S.tension>S.ease>S.trim");
    });
  });

  describe("scopesCalledAheadIn", () => {
    it("names a scope whose function calls a private function the file defines below it", () => {
      const program = programOf({
        "a.cnx":
          "scope S {\n  public u32 run() { return hidden(); }\n  private u32 hidden() { return 1; }\n}",
      });

      expect([...program.scopesCalledAheadIn("a.cnx")]).toEqual(["S"]);
    });

    it("names no scope for a public function called from above: its header declares it", () => {
      const program = programOf({
        "a.cnx":
          "scope S {\n  public u32 run() { return shown(); }\n  public u32 shown() { return 1; }\n}",
      });

      expect([...program.scopesCalledAheadIn("a.cnx")]).toEqual([]);
    });

    it("names no scope for a private function called from below", () => {
      const program = programOf({
        "a.cnx":
          "scope S {\n  private u32 hidden() { return 1; }\n  public u32 run() { return hidden(); }\n}",
      });

      expect([...program.scopesCalledAheadIn("a.cnx")]).toEqual([]);
    });

    it("names no scope for a private function another file defines: that part writes it", () => {
      const program = programOf({
        "home.cnx": "scope S {\n  public u32 run() { return hidden(); }\n}",
        "later.cnx": "scope S {\n  private u32 hidden() { return 1; }\n}",
      });

      expect([...program.scopesCalledAheadIn("home.cnx")]).toEqual([]);
      expect([...program.scopesCalledAheadIn("later.cnx")]).toEqual([]);
    });

    it("names none for a file with no call", () => {
      const program = programOf({ "a.cnx": "u32 x <- 1;" });

      expect([...program.scopesCalledAheadIn("a.cnx")]).toEqual([]);
      expect([...program.scopesCalledAheadIn("other.cnx")]).toEqual([]);
    });
  });
});
