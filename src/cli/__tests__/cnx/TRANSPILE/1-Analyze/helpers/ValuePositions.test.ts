/**
 * #1754: 2.1 decides once the type each value site lands a value in -- its
 * destination -- and stores it on the site, for 2.1's checks and 2.2's
 * spelling to read alike.
 */
import { describe, expect, it } from "vitest";
import ValuePositions from "../../../../../../cnx/TRANSPILE/1-Analyze/helpers/ValuePositions";
import testAnalysisContextFor from "../testAnalysisContextFor";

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

  it("records no destination for a comparison operand", () => {
    const found = destinations(
      "void t(u8 a, u8 b) {\n    bool c <- a < b;\n}\n",
    );
    expect(found).toContainEqual({ kind: "comparison", destination: null });
    // The control: the comparison's own site has one
    expect(found).toContainEqual({ kind: "declaration", destination: "bool" });
  });
});
