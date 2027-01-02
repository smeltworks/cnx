/**
 * How a test's markers are read. `marker-spellings.test.ts` holds the tests
 * themselves to these spellings.
 */

import TestMarkers from "../TestMarkers";

describe("TestMarkers.has", () => {
  const has = (source: string): boolean =>
    TestMarkers.has("test-no-warnings", source);

  it.each([
    ["on a line of its own", "// test-no-warnings\nvoid main() {}"],
    ["with extra white space", "//   test-no-warnings   \nvoid main() {}"],
    ["indented", "code();\n    // test-no-warnings\nvoid main() {}"],
  ])("finds a marker %s", (_label, source) => {
    expect(has(source)).toBe(true);
  });

  it("is case sensitive, and says so loudly (#1555 review)", () => {
    // Seven marker rows carried `i` and `test-execution` did not, so
    // `// TEST-ERROR` was a valid marker while `// TEST-EXECUTION` was a hard
    // error -- two spelling policies in a table promising one spelling each.
    // Settled strict: that is what the promise means.
    const source = "// TEST-NO-WARNINGS\nvoid main() {}";
    expect(has(source)).toBe(false);

    // Not ignored, though -- which is the half that matters. `MARKER_SHAPED`
    // keeps its `i`, so the wrong case is caught as an ATTEMPT at a marker and
    // reported, rather than silently doing nothing.
    expect(TestMarkers.findUnrecognizedSpellings(source)).toEqual([
      { marker: "test-no-warnings", line: 1, text: "// TEST-NO-WARNINGS" },
    ]);
  });

  it.each([
    ["a source without it", "void main() {}"],
    // #1555: the block form was the ONLY spelling read, which nothing had
    // decided. Every other marker is a line comment, so the line form is the
    // one spelling, and marker-spellings.test.ts catches a test that still
    // carries this one.
    ["the block form", "/* test-no-warnings */\nvoid main() {}"],
    // Three of the guard's first six hits were prose exactly like this
    [
      "prose that merely mentions it",
      "// This fixture is test-no-warnings rather than test-execution\nvoid main() {}",
    ],
  ])("does not find the marker in %s", (_label, source) => {
    expect(has(source)).toBe(false);
  });

  it("refuses a marker that it does not know", () => {
    expect(() => TestMarkers.has("test-no-such-marker", "")).toThrow(
      'Unknown test marker "test-no-such-marker"',
    );
  });
});

/**
 * Issue #1219: fixture -> ADR linkage.
 *
 * The detection logic is the part of the matrix that can silently lie, so these
 * tests assert both directions: that a real marker is found, and that things
 * which merely LOOK like markers are not.
 */
describe("TestMarkers.adrsOf", () => {
  it("finds a single marker", () => {
    expect(TestMarkers.adrsOf("// test-adr: 051\n")).toEqual(["051"]);
  });

  it("finds several comma-separated ADRs in one marker", () => {
    expect(TestMarkers.adrsOf("// test-adr: 051, 057, 006\n")).toEqual([
      "051",
      "057",
      "006",
    ]);
  });

  it("finds markers spread across several lines", () => {
    const source = "// test-adr: 051\nu8 x <- 1;\n// test-adr: 013\n";
    expect(TestMarkers.adrsOf(source)).toEqual(["051", "013"]);
  });

  it("deduplicates a repeated ADR", () => {
    expect(TestMarkers.adrsOf("// test-adr: 051\n// test-adr: 51\n")).toEqual([
      "051",
    ]);
  });

  it.each([
    ["bare number", "// test-adr: 51", "051"],
    ["two digits", "// test-adr: 6", "006"],
    ["ADR- prefix", "// test-adr: ADR-051", "051"],
    ["lowercase prefix", "// test-adr: adr-051", "051"],
    ["extra whitespace", "//   test-adr:   051   ", "051"],
    ["indented", "    // test-adr: 051", "051"],
  ])("normalizes %s", (_label, source, expected) => {
    expect(TestMarkers.adrsOf(source)).toEqual([expected]);
  });

  it.each([
    ["prose ADR mention", "// ADR-051: Division by zero detection"],
    // Pins the OUTER marker regex. Without this case a regex loosened to
    // /(?:test-)?adr[:-]/ still passes, because every other prose example has
    // trailing text the inner validator rejects -- the guard would hold only
    // by coincidence.
    ["bare ADR reference with no trailing text", "// ADR-051"],
    ["bare ADR reference, lowercase", "// adr-051"],
    [
      "qualifying NOTE",
      "// NOTE (ADR-063 / #1117): these calls used to be written",
    ],
    ["mid-sentence reference", "// widen ADR-029's nominal-typing rule."],
    ["block comment form", "/* test-adr: 051 */"],
    ["no marker at all", "u8 x <- 1;"],
    ["marker without a number", "// test-adr: division"],
    ["four digits", "// test-adr: 1051"],
  ])("does not treat %s as a coverage claim", (_label, source) => {
    expect(TestMarkers.adrsOf(source)).toEqual([]);
  });

  it("keeps valid ADRs when one entry in the list is malformed", () => {
    expect(TestMarkers.adrsOf("// test-adr: 051, banana, 013")).toEqual([
      "051",
      "013",
    ]);
  });
});

describe("TestMarkers.takesOnlyCpp", () => {
  it("is true of a test only C++ takes, whose project asks for C++", () => {
    expect(TestMarkers.takesOnlyCpp("// test-cpp-only\nu32 x <- 1;")).toBe(
      true,
    );
  });

  // NEGATIVE CONTROL -- a test C takes leaves the language to its run
  it.each([["// test-c-only\nu32 x <- 1;"], ["u32 x <- 1;"]])(
    "is false of %j, which C takes",
    (source) => {
      expect(TestMarkers.takesOnlyCpp(source)).toBe(false);
    },
  );
});
