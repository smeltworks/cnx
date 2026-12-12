/**
 * #1754: 2.1 decides once the type each value site lands a value in -- its
 * destination -- and stores it on the site, for 2.1's checks and 2.2's
 * spelling to read alike.
 */
import { describe, expect, it } from "vitest";
import ValuePositions from "../../../../../../cnx/TRANSPILE/1-Analyze/helpers/ValuePositions";
import StatementNodes from "../../../../../../cnx/utils/StatementNodes";
import testAnalysisContextFor from "../testAnalysisContextFor";
import headerFlagsTable from "../headerFlagsTable";

/** Each distinct site the walk recorded: its kind, and its destination's type */
const destinations = (
  source: string,
  helpers?: Record<string, string>,
): Array<{ kind: string; destination: string | null }> => {
  const { syntax, context } = testAnalysisContextFor(source, {
    cppMode: false,
    helpers,
  });
  const { sites } = ValuePositions.of(syntax, context);
  return [...new Set(sites.values())].map((at) => ({
    kind: at.site.kind,
    destination: at.destination?.typeName ?? null,
  }));
};

describe("ValuePositions -- each site's destination type", () => {
  // #2160 review: ADR-044's clamp decides from the type a target writes. With
  // no step, that is the root of the chain walk -- the variable's own type,
  // its overflow behavior with it -- for `x`, `this.x` and `global.x`
  it("records a bare, a global. and a this. target's own type, with its behavior, as an assignment's destination", () => {
    const { syntax, context } = testAnalysisContextFor(
      [
        "wrap u8 w <- 0;",
        "clamp u8 c <- 0;",
        "scope S {",
        "    wrap u8 m <- 0;",
        "    public void f() {",
        "        this.m <- 1;",
        "    }",
        "}",
        "void f() {",
        "    w <- 1;",
        "    global.c <- 1;",
        "}",
      ].join("\n"),
      { cppMode: false },
    );
    const { sites } = ValuePositions.of(syntax, context);
    const written = syntax.members
      .flatMap((entry) => StatementNodes.assignments(entry.declaration))
      .map((site) => ValuePositions.assignedTo(sites, site));

    expect(written.map((t) => [t?.typeName, t?.overflow])).toEqual([
      ["u8", "wrap"],
      ["u8", "wrap"],
      ["u8", "clamp"],
    ]);
  });

  // #1754 review: an assignment's destination is read through one accessor,
  // which refuses a value the walk never reached rather than reading it as
  // "no destination"
  it("reads an assignment's destination off its value's site, and refuses an assignment the walk never placed", () => {
    const { syntax, context } = testAnalysisContextFor(
      "void f(mut u16 n) {\n    n <- 1;\n}\n",
      { cppMode: false },
    );
    const { sites } = ValuePositions.of(syntax, context);
    const [site] = syntax.members.flatMap((entry) =>
      StatementNodes.assignments(entry.declaration),
    );
    expect(ValuePositions.assignedTo(sites, site)?.typeName).toBe("u16");
    expect(() => ValuePositions.assignedTo(new Map(), site)).toThrow(
      "2.1's value walk gave this value a site",
    );
  });

  it("records the declared type as an initializer's destination", () => {
    expect(destinations("void t() {\n    u16 x <- 5;\n}\n")).toContainEqual({
      kind: "declaration",
      destination: "u16",
    });
  });

  it("records the parameter's type for an argument to a function declared in an included file", () => {
    expect(
      destinations("void t() {\n    take(7);\n}\n", {
        "lib.cnx": "void take(u16 v) {\n}\n",
      }),
    ).toContainEqual({ kind: "argument", destination: "u16" });
  });

  it("records the return type for a return", () => {
    expect(destinations("u8 t() {\n    return 1;\n}\n")).toContainEqual({
      kind: "return",
      destination: "u8",
    });
  });

  it("records the target's type for an assignment's value", () => {
    expect(
      destinations("void t(mut u32 n) {\n    n <- 5;\n}\n"),
    ).toContainEqual({ kind: "assignment", destination: "u32" });
  });

  it("records the field's type for a field of a struct declared in an included file", () => {
    expect(
      destinations("void t() {\n    Point p <- {x: 1, y: 2};\n}\n", {
        "geo.cnx": "struct Point {\n    i16 x;\n    i16 y;\n}\n",
      }),
    ).toContainEqual({ kind: "field", destination: "i16" });
  });

  // #1754 review: whether an initializer builds a header's struct is decided
  // once, on each of its fields' sites, for the checks that judge a header
  // field by the header's rules
  it("records on each field's site whether its initializer builds a header's struct", () => {
    const { syntax, context } = testAnalysisContextFor(
      [
        "struct Local {",
        "    u8 whole;",
        "}",
        "void t() {",
        "    HeaderFlags h <- { whole: 200, part: 5 };",
        "    Local l <- { whole: 200 };",
        "}",
      ].join("\n"),
      { symbolTable: headerFlagsTable(), cppMode: false },
    );
    const { sites } = ValuePositions.of(syntax, context);
    const fields = [...new Set(sites.values())].flatMap((at) =>
      at.site.kind === "field"
        ? [
            [
              at.site.field,
              at.site.buildsHeaderStruct,
              at.destination?.typeName,
            ],
          ]
        : [],
    );
    expect(fields).toEqual([
      ["whole", true, "u8"],
      ["part", true, "u8"],
      ["whole", false, "u8"],
    ]);
  });

  it("records no destination for a comparison operand", () => {
    const found = destinations(
      "void t(u8 a, u8 b) {\n    bool c <- a < b;\n}\n",
    );
    expect(found).toContainEqual({ kind: "comparison", destination: null });
    // The control: the comparison's own site has one
    expect(found).toContainEqual({ kind: "declaration", destination: "bool" });
  });
});
