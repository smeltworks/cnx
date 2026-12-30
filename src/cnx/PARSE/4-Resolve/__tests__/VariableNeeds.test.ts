/**
 * ADR-030 (#2275): which variable of a scope is declared from which, the
 * order C defines them in, and the variables declared from themselves.
 *
 * Each case runs the real 1.3 resolver and builds the real program, and asks
 * the program, which is how every later pass reads the answer.
 */
import { beforeEach, describe, expect, it } from "vitest";
import ProgramLowering from "../../2-Parse/ProgramLowering";
import parse from "../../3-Declare/cnx/__tests__/testHelpers";
import CnxResolver from "../../3-Declare/cnx/index";
import SymbolRegistry from "../../3-Declare/SymbolRegistry";
import Program from "../Program";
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

/** `cNames` in the order C defines them */
function ordered(program: IProgram, cNames: readonly string[]): string[] {
  return [...cNames].sort(
    (a, b) =>
      (program.scopeVariableRankOf(a) ?? -1) -
      (program.scopeVariableRankOf(b) ?? -1),
  );
}

/** Where `needle` is written in `source`, the `nth` time */
function at(source: string, needle: string, nth = 1) {
  let index = -1;
  for (let i = 0; i < nth; i++) {
    index = source.indexOf(needle, index + 1);
  }
  expect(index).toBeGreaterThanOrEqual(0);
  const before = source.slice(0, index);
  return {
    line: before.split("\n").length,
    column: index - before.lastIndexOf("\n") - 1,
  };
}

describe("VariableNeeds", () => {
  describe("the order C defines a scope's variables in", () => {
    it("is the order of the file where no variable is declared from one below it", () => {
      const program = programOf({
        "rig.cnx": [
          "scope Rig {",
          "  public u32 count <- 4;",
          "  public u32 part <- count * 3;",
          "  public u32 total <- part + count;",
          "  public u32 aside <- 1;",
          "}",
        ].join("\n"),
      });

      expect(
        ordered(program, [
          "Rig__aside",
          "Rig__total",
          "Rig__part",
          "Rig__count",
        ]),
      ).toEqual(["Rig__count", "Rig__part", "Rig__total", "Rig__aside"]);
    });

    it("puts a variable after the variables its initializer and its array sizes name, declared below it", () => {
      const program = programOf({
        "rig.cnx": [
          "scope Rig {",
          "  public u32 total <- part + 2;",
          "  public mut u8[count] buffer;",
          "  public u32 aside <- 1;",
          "  public u32 part <- this.count * 3;",
          "  public u32 count <- 4;",
          "}",
        ].join("\n"),
      });

      expect(
        ordered(program, [
          "Rig__total",
          "Rig__buffer",
          "Rig__aside",
          "Rig__part",
          "Rig__count",
        ]),
      ).toEqual([
        "Rig__count",
        "Rig__part",
        "Rig__total",
        "Rig__buffer",
        "Rig__aside",
      ]);
    });

    it("takes a name for the scope's variable under a file's variable of that name, and `global.` for the file's", () => {
      const source = [
        "u32 N <- 4;",
        "scope Rig {",
        "  public u32 M <- N;",
        "  public u32 fromFile <- global.N;",
        "  public u32 N <- 10;",
        "}",
      ].join("\n");
      const program = programOf({ "rig.cnx": source });

      expect(ordered(program, ["Rig__M", "Rig__fromFile", "Rig__N"])).toEqual([
        "Rig__N",
        "Rig__M",
        "Rig__fromFile",
      ]);
      // NEGATIVE CONTROL: `fromFile` is declared from no variable of the
      // scope, so it keeps its place under `M`
      expect(program.scopeVariableRankOf("Rig__fromFile")).toBe(2);
    });

    it("takes a variable for the same one however it is spelled", () => {
      const program = programOf({
        "rig.cnx": [
          "scope Rig {",
          "  public u32 bare <- low + 1;",
          "  public u32 low <- 1;",
          "  public u32 viaThis <- this.middle + 1;",
          "  public u32 middle <- 2;",
          "  public u32 viaScope <- global.Rig.high + 1;",
          "  public u32 high <- 3;",
          "}",
        ].join("\n"),
      });

      expect(
        ordered(program, [
          "Rig__bare",
          "Rig__low",
          "Rig__viaThis",
          "Rig__middle",
          "Rig__viaScope",
          "Rig__high",
        ]),
      ).toEqual([
        "Rig__low",
        "Rig__bare",
        "Rig__middle",
        "Rig__viaThis",
        "Rig__high",
        "Rig__viaScope",
      ]);
    });

    it("puts a variable that a C++ constructor builds after its arguments, declared below it", () => {
      const program = programOf({
        "rig.cnx": [
          "scope Rig {",
          "  Widget widget(size, depth);",
          "  u32 aside <- 1;",
          "  u32 size <- 4;",
          "  u32 depth <- 2;",
          "}",
        ].join("\n"),
      });

      expect(
        ordered(program, [
          "Rig__widget",
          "Rig__aside",
          "Rig__size",
          "Rig__depth",
        ]),
      ).toEqual(["Rig__size", "Rig__depth", "Rig__widget", "Rig__aside"]);
    });

    it("puts the variables of a later part after the home's", () => {
      const program = programOf({
        "home.cnx": [
          "scope Rig {",
          "  public u32 homeTotal <- homeCount + 1;",
          "  public u32 homeCount <- 4;",
          "}",
        ].join("\n"),
        "later.cnx": [
          "scope Rig {",
          "  public u32 laterTotal <- laterCount + homeTotal;",
          "  public u32 laterCount <- 2;",
          "}",
        ].join("\n"),
      });

      expect(
        ordered(program, [
          "Rig__laterTotal",
          "Rig__laterCount",
          "Rig__homeTotal",
          "Rig__homeCount",
        ]),
      ).toEqual([
        "Rig__homeCount",
        "Rig__homeTotal",
        "Rig__laterCount",
        "Rig__laterTotal",
      ]);
    });

    it("lets no declaration of the home name a variable of a later part, whatever line declares it", () => {
      const home = [
        "scope Rig {",
        "  public u32 fromLater <- late + 1;",
        "  public u32 read() {",
        "    return late;",
        "  }",
        "}",
      ].join("\n");
      // `late` is on a line below the home's use, and on one above it
      const later = (blankLines: number) =>
        [
          ...Array.from({ length: blankLines }, () => ""),
          "scope Rig {",
          "  public u32 late <- 2;",
          "}",
        ].join("\n");

      for (const blankLines of [0, 6]) {
        const program = programOf({
          "home.cnx": home,
          "later.cnx": later(blankLines),
        });

        expect(
          program.bindValue("home.cnx", null, "late", at(home, "late + 1")),
        ).toBeNull();
        // NEGATIVE CONTROL: a function of the home names it
        expect(
          program.bindValue("home.cnx", null, "late", at(home, "late;")),
        ).toMatchObject({ kind: "variable" });
      }
    });

    it("has no place for a file's variable or a name it does not know", () => {
      const program = programOf({
        "rig.cnx": [
          "u32 base <- 1;",
          "scope Rig {",
          "  public u32 n <- 2;",
          "}",
        ].join("\n"),
      });

      expect(program.scopeVariableRankOf("Rig__n")).toBe(0);
      expect(program.scopeVariableRankOf("base")).toBeUndefined();
      expect(program.scopeVariableRankOf("Rig__nowhere")).toBeUndefined();
    });
  });

  describe("a variable declared from itself", () => {
    it("is found at each name on the way round, with the variables it goes through", () => {
      const source = [
        "scope Keel {",
        "  public u32 floor <- rider + 1;",
        "  public u32 rider <- limber + 1;",
        "  public u32 limber <- floor + 1;",
        "}",
      ].join("\n");
      const program = programOf({ "keel.cnx": source });

      expect(
        program.declaredFromItselfAt("keel.cnx", at(source, "rider + 1")),
      ).toEqual(["Keel.floor", "Keel.rider", "Keel.limber", "Keel.floor"]);
      expect(
        program.declaredFromItselfAt("keel.cnx", at(source, "limber + 1")),
      ).toEqual(["Keel.rider", "Keel.limber", "Keel.floor", "Keel.rider"]);
      expect(
        program.declaredFromItselfAt("keel.cnx", at(source, "floor + 1")),
      ).toEqual(["Keel.limber", "Keel.floor", "Keel.rider", "Keel.limber"]);
    });

    it("is found through `this.` and through the scope's name", () => {
      const source = [
        "scope Keel {",
        "  public u32 stem <- this.apron + 1;",
        "  public u32 apron <- global.Keel.stem + 1;",
        "}",
      ].join("\n");
      const program = programOf({ "keel.cnx": source });

      expect(
        program.declaredFromItselfAt("keel.cnx", at(source, "this.apron")),
      ).toEqual(["Keel.stem", "Keel.apron", "Keel.stem"]);
      expect(
        program.declaredFromItselfAt("keel.cnx", at(source, "global.Keel")),
      ).toEqual(["Keel.apron", "Keel.stem", "Keel.apron"]);
    });

    it("is found through the size of an array", () => {
      const source = [
        "scope Keel {",
        "  public mut u8[span] strakes;",
        "  public u32 span <- strakes.type_element_count;",
        "}",
      ].join("\n");
      const program = programOf({ "keel.cnx": source });

      expect(
        program.declaredFromItselfAt("keel.cnx", at(source, "span] strakes")),
      ).toEqual(["Keel.strakes", "Keel.span", "Keel.strakes"]);
      expect(
        program.declaredFromItselfAt("keel.cnx", at(source, "strakes.type")),
      ).toEqual(["Keel.span", "Keel.strakes", "Keel.span"]);
    });

    it("is not found at a name that leads to such a variable and not back, nor at any other name", () => {
      const source = [
        "u32 base <- 1;",
        "scope Keel {",
        "  public u32 scarf <- bolt + 1;",
        "  public u32 bolt <- scarf + base;",
        "  public u32 beside <- scarf + 1;",
        "  public u32 port <- garboard + 1;",
        "  public u32 starboard <- garboard + port;",
        "  public u32 garboard <- 3;",
        "}",
      ].join("\n");
      const program = programOf({ "keel.cnx": source });
      const found = (needle: string, nth = 1) =>
        program.declaredFromItselfAt("keel.cnx", at(source, needle, nth));

      expect(found("bolt + 1")).toEqual([
        "Keel.scarf",
        "Keel.bolt",
        "Keel.scarf",
      ]);
      // NEGATIVE CONTROLS: `beside` is declared from `scarf`, which nothing
      // leads back from; two variables reach `garboard`; `base` is the file's
      expect(found("scarf + 1")).toBeNull();
      expect(found("garboard + 1")).toBeNull();
      expect(found("garboard + port")).toBeNull();
      expect(found("port;")).toBeNull();
      expect(found("base;")).toBeNull();
      // and a position that holds no name, or a file the run does not hold
      expect(
        program.declaredFromItselfAt("keel.cnx", { line: 1, column: 0 }),
      ).toBeNull();
      expect(
        program.declaredFromItselfAt("nowhere.cnx", at(source, "bolt + 1")),
      ).toBeNull();
    });

    it("is not the variable's own name in its declaration, which binds nothing there", () => {
      const source = [
        "scope Keel {",
        "  public u32 heel <- this.heel + 1;",
        "}",
      ].join("\n");
      const program = programOf({ "keel.cnx": source });

      expect(
        program.declaredFromItselfAt("keel.cnx", at(source, "heel + 1")),
      ).toBeNull();
      expect(
        program.bindValue("keel.cnx", "this", "heel", at(source, "heel + 1")),
      ).toBeNull();
    });
  });
});
