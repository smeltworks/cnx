/**
 * Issue #1219: per-ADR occupancy built from the fixture corpus.
 *
 * The claim under test is that a cell is occupied only when a fixture really
 * exercises it. The cases that matter are the ones where a plausible
 * implementation would over-claim: a fixture holding two contexts, and a
 * diagnostic with no usable position.
 */

import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";

import FixtureOccupancy from "../matrix/FixtureOccupancy";
import MatrixCell from "../matrix/MatrixCell";
import StubCompilers from "../../src/cli/__tests__/StubCompilers";

let dir: string;

const write = (name: string, body: string): string => {
  const path = join(dir, name);
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, body, "utf-8");
  return path;
};

const occupancyFor = async (adr: string, fixtures: string[]) =>
  (await FixtureOccupancy.build(fixtures, dir)).get(adr);

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "cnx-matrix-occ-"));
});

afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

describe("FixtureOccupancy.build", () => {
  it("ignores a fixture with no test-adr marker", async () => {
    const fixture = write("plain.test.cnx", "u8 x <- 1;\n");
    expect((await FixtureOccupancy.build([fixture], dir)).size).toBe(0);
  });

  it("asks the compiler about itself once, however many fixtures it reads", async () => {
    // A process for each fixture that reads a header otherwise, over every
    // marked fixture of the corpus
    const stubs = new StubCompilers(dir);
    mkdirSync(join(dir, "bin"));
    stubs.aroundGcc(join(dir, "bin", "gcc"), "gcc 13");
    vi.stubEnv("PATH", [join(dir, "bin"), process.env.PATH].join(delimiter));
    write("sensor.h", "int sensor_read(void);\n");
    const fixtures = ["one", "two", "three"].map((name) =>
      write(
        `${name}.test.cnx`,
        '// test-adr: 057\n#include "sensor.h"\nu8 x <- 1;\n',
      ),
    );

    await FixtureOccupancy.build(fixtures, dir);

    expect(stubs.asked()).toEqual([StubCompilers.SEARCH_LIST]);
  });

  it("places an error fixture in the cell its diagnostic resolves to", async () => {
    const fixture = write(
      "division.test.cnx",
      "// test-adr: 051\nu32 ZERO <- 0;\nvoid go() {\n    u32 bad <- 10 / ZERO;\n}\n",
    );
    write("division.expected.error", "4:20 error[E0800]: Division by zero\n");

    const occupancy = await occupancyFor("051 E0800", [fixture]);
    expect([...occupancy!.cells.keys()]).toEqual([
      MatrixCell.key("top-level-function", "same-file"),
    ]);
  });

  it("occupies a cell from provenance when the fixture has no diagnostic", async () => {
    // #1241: THE regression this mechanism exists for. ADR-057 governs
    // resolution SUCCEEDING, so its fixtures assert generated C and emit no
    // diagnostic. Context used to be derived only from an `.expected.error`
    // position, so eleven real fixtures occupied nothing and seventeen declared
    // cells sat `warn` with no path to green -- an observability gap that
    // writing more fixtures could not have closed.
    //
    // Note there is deliberately NO `.expected.error` written here.
    const fixture = write(
      "bare-member.test.cnx",
      "// test-adr: 057\n" +
        "scope Counter {\n" +
        "    mut u32 value <- 0;\n" +
        "    public void bump() {\n" +
        "        value <- value + 1;\n" +
        "    }\n" +
        "}\n",
    );

    const occupancy = await occupancyFor("057 binds-scope", [fixture]);
    expect([...occupancy!.cells.keys()]).toEqual([
      MatrixCell.key("scope-method", "same-file"),
    ]);
    expect(occupancy!.fixturesWithoutContext).toEqual([]);
  });

  it("does not invent provenance where the rule declines to fire", async () => {
    // The negative control for the test above. A scope VARIABLE named like a
    // global type must not capture it (ADR-057), so the rule correctly does
    // nothing -- and a mechanism that credited a cell anyway would report
    // coverage for behavior no fixture exercises.
    const fixture = write(
      "no-capture.test.cnx",
      "// test-adr: 057\nu8 plain <- 1;\nvoid go() {\n    u8 local <- 2;\n}\n",
    );

    const all = await FixtureOccupancy.build([fixture], dir);
    for (const rule of ["binds-local", "binds-scope", "binds-global"]) {
      expect(all.get(`057 ${rule}`)).toBeUndefined();
    }
    expect(all.get("057")!.cells.size).toBe(0);
    expect(all.get("057")!.fixturesWithoutContext).toEqual([
      "no-capture.test.cnx",
    ]);
  });

  it("credits a global bound from a scope member to binds-global only", async () => {
    // #1187: the one table ADR-057 had placed by where a name is written, so a
    // scope member reading a global sat in the cell scope-member reads already
    // filled, and a broken global binding there was invisible
    const fixture = write(
      "global-arg.test.cnx",
      "// test-adr: 057\n" +
        "u8 PIN <- 10;\n" +
        "scope Fails {\n" +
        "    public u8 copy <- PIN;\n" +
        "}\n",
    );

    const all = await FixtureOccupancy.build([fixture], dir);
    expect([...all.get("057 binds-global")!.cells.keys()]).toEqual([
      MatrixCell.key("scope-member", "same-file"),
    ]);
    expect(all.get("057 binds-scope")).toBeUndefined();
  });

  it("uses the include graph for the relationship, not just the context", async () => {
    write("provider.cnx", "u32 ZERO <- 0;\n");
    const fixture = write(
      "consumer.test.cnx",
      '// test-adr: 051\n#include "provider.cnx"\nvoid go() {\n    u32 bad <- 10 / ZERO;\n}\n',
    );
    write("consumer.expected.error", "4:20 error[E0800]: Division by zero\n");

    const occupancy = await occupancyFor("051 E0800", [fixture]);
    expect([...occupancy!.cells.keys()]).toEqual([
      MatrixCell.key("top-level-function", "imported-direct"),
    ]);
  });

  it("does not move a cell when the provider gains an unrelated include", async () => {
    // #1402: the relationship is the hop count to the declaration under test,
    // not the deepest chain the fixture happens to reach. `ZERO` is one hop
    // away whatever `provider.cnx` includes for reasons of its own.
    write("unrelated.cnx", "u8 OTHER <- 1;\n");
    write("provider.cnx", '#include "unrelated.cnx"\nu32 ZERO <- 0;\n');
    const fixture = write(
      "consumer.test.cnx",
      '// test-adr: 051\n#include "provider.cnx"\nvoid go() {\n    u32 bad <- 10 / ZERO;\n}\n',
    );
    write("consumer.expected.error", "4:20 error[E0800]: Division by zero\n");

    const occupancy = await occupancyFor("051 E0800", [fixture]);
    expect([...occupancy!.cells.keys()]).toEqual([
      MatrixCell.key("top-level-function", "imported-direct"),
    ]);
  });

  it("measures the nearest include path to a declaration reached two ways", async () => {
    // #1402: `provider.cnx` is included directly and again through
    // `middle.cnx`; a declaration the fixture includes itself is one hop away.
    write("provider.cnx", "u32 ZERO <- 0;\n");
    write("middle.cnx", '#include "provider.cnx"\nu8 MIDDLE <- 1;\n');
    const fixture = write(
      "consumer.test.cnx",
      '// test-adr: 051\n#include "middle.cnx"\n#include "provider.cnx"\nvoid go() {\n    u32 bad <- 10 / ZERO;\n}\n',
    );
    write("consumer.expected.error", "5:20 error[E0800]: Division by zero\n");

    const occupancy = await occupancyFor("051 E0800", [fixture]);
    expect([...occupancy!.cells.keys()]).toEqual([
      MatrixCell.key("top-level-function", "imported-direct"),
    ]);
  });

  it("credits a diagnostic reported inside an included file to the provider side", async () => {
    // #1402: an `.expected.error` line prefixed with another file's path sits
    // in that file, one include away.
    const lib = write("lib.cnx", "void fromLib() {\n    u8 v <- this.x;\n}\n");
    const fixture = write(
      "consumer.test.cnx",
      '// test-adr: 016\n#include "lib.cnx"\nu8 main() {\n    return 0;\n}\n',
    );
    write(
      "consumer.expected.error",
      `${lib}:2:13 error[E0431]: 'this' can only be used inside a scope\n`,
    );

    const occupancy = await occupancyFor("016 E0431", [fixture]);
    expect([...occupancy!.cells.keys()]).toEqual([
      MatrixCell.key("top-level-function", "exercised-from-one-away"),
    ]);
  });

  it("never guesses a cell for a position whose declaration was not recorded, in a fixture that includes", async () => {
    // #1402: a cast leaf carries no binding (#2429), so the pass records no
    // declaration; with an include in the run the position occupies no cell.
    write("provider.cnx", "u32 ZERO <- 0;\n");
    const fixture = write(
      "consumer.test.cnx",
      '// test-adr: 051\n#include "provider.cnx"\nvoid go() {\n    u32 bad <- 10 / (u32)ZERO;\n}\n',
    );
    write("consumer.expected.error", "4:20 error[E0800]: Division by zero\n");

    const occupancy = await occupancyFor("051 E0800", [fixture]);
    expect([...occupancy!.cells.keys()]).toEqual([]);
  });

  it("measures a position about itself as same-file whatever the fixture includes", async () => {
    // #1402 review: a literal divisor is about no declaration, so an
    // unrelated include moves nothing
    write("provider.cnx", "u32 ZERO <- 0;\n");
    const fixture = write(
      "literal.test.cnx",
      '// test-adr: 051\n#include "provider.cnx"\nvoid go() {\n    u32 bad <- 10 / 0;\n}\n',
    );
    write("literal.expected.error", "4:20 error[E0800]: Division by zero\n");

    const occupancy = await occupancyFor("051 E0800", [fixture]);
    expect([...occupancy!.cells.keys()]).toEqual([
      "top-level-function|same-file",
    ]);
  });

  it("measures a conflict between two definitions in the fixture as same-file beside an unrelated include", async () => {
    write("unrelated.cnx", "u32 OTHER <- 1;\n");
    const fixture = write(
      "dup.test.cnx",
      '// test-adr: 016\n#include "unrelated.cnx"\nu32 twiceVar <- 1;\nu32 twiceVar <- 2;\n',
    );
    write("dup.expected.error", "3:0 error[E0425]: Symbol conflict\n");

    const occupancy = await occupancyFor("016 E0425", [fixture]);
    expect([...occupancy!.cells.keys()]).toEqual(["global-variable|same-file"]);
  });

  it("measures a file-scope struct literal's field to the struct's declaration", async () => {
    // #1402 review: the string<4> E0864 overflows is the imported field
    write("cfg.cnx", "struct Cfg {\n    string<4> label;\n}\n");
    const fixture = write(
      "field.test.cnx",
      '// test-adr: 045\n#include "cfg.cnx"\nCfg g <- { label: "tooLong" };\n',
    );
    write(
      "field.expected.error",
      "3:18 error[E0864]: String literal (7 chars) exceeds string<4> capacity\n",
    );

    const occupancy = await occupancyFor("045 E0864", [fixture]);
    expect([...occupancy!.cells.keys()]).toEqual([
      "global-variable|imported-direct",
    ]);
  });

  it("measures an integer struct field's range error to the struct's declaration", async () => {
    write("cfg.cnx", "struct Cfg {\n    u8 label;\n}\n");
    const fixture = write(
      "range.test.cnx",
      '// test-adr: 024\n#include "cfg.cnx"\nCfg g <- { label: 300 };\n',
    );
    write(
      "range.expected.error",
      "3:18 error[E0868]: Value 300 exceeds u8 range (0 to 255)\n",
    );

    const occupancy = await occupancyFor("024 E0868", [fixture]);
    expect([...occupancy!.cells.keys()]).toEqual([
      "global-variable|imported-direct",
    ]);
  });

  it("never guesses same-file for a position whose fixture includes a system header", async () => {
    // #1523: `<math.h>` resolves to no file, so it is in no include graph,
    // but `M_PI` is still declared there. With no declaration recorded, the
    // fixture including nothing it can see does not make the position local.
    const fixture = write(
      "system.test.cnx",
      "// test-adr: 024\n#include <math.h>\nvoid go() {\n    u32 i <- 3;\n    f64 x <- i * M_PI;\n}\n",
    );
    write(
      "system.expected.error",
      "5:13 error[E0810]: Binary operator combines operands of different essential type categories (integer and floating)\n",
    );

    const occupancy = await occupancyFor("024 E0810", [fixture]);
    expect([...occupancy!.cells.keys()]).toEqual([]);
    // the run preprocesses `<math.h>` for its macros, which a CI runner takes
    // longer than the 5s default to do
  }, 60_000);

  it("counts a C header that declares the construct as an include hop", async () => {
    // #1523: `lib_value` is declared in `lib.h`, so the fixture uses it from
    // one include away. It is not a same-file use.
    write("lib.h", "int lib_value(void);\n");
    const fixture = write(
      "external.test.cnx",
      '// test-adr: 070\n// test-c-only\n#include "lib.h"\nvoid go() {\n    lib_value();\n}\n',
    );
    write(
      "external.expected.error",
      "5:4 error[E0708]: Return value of non-void function 'lib_value' is discarded\n",
    );

    const occupancy = await occupancyFor("070 E0708", [fixture]);
    expect([...occupancy!.cells.keys()]).toEqual([
      MatrixCell.key("top-level-function", "imported-direct"),
    ]);
  });

  it("credits a rule that fires in an included file to the provider side", async () => {
    // #1402 / #1545: the rule fires inside `counter.cnx`, which the fixture
    // exercises from one include away. Its context is read from the file the
    // rule fired in, so the fixture is not left with no derivable context.
    write(
      "counter.cnx",
      "scope Counter {\n" +
        "    mut u32 value <- 0;\n" +
        "    public void bump() {\n" +
        "        value <- value + 1;\n" +
        "    }\n" +
        "}\n",
    );
    const fixture = write(
      "exercise.test.cnx",
      '// test-adr: 057\n#include "counter.cnx"\nvoid go() {\n    Counter.bump();\n}\n',
    );

    const occupancy = await occupancyFor("057 binds-scope", [fixture]);
    expect([...occupancy!.cells.keys()]).toEqual([
      MatrixCell.key("scope-method", "exercised-from-one-away"),
    ]);
  });

  it("does not credit a context the fixture merely contains", async () => {
    // The fixture declares BOTH a scope and a top-level function, but the
    // diagnostic is inside the scope method. Only that cell may be occupied --
    // a file-structure derivation would claim both.
    const fixture = write(
      "both.test.cnx",
      [
        "// test-adr: 051",
        "u32 ZERO <- 0;",
        "void topLevel() {",
        "    u32 fine <- 1;",
        "}",
        "scope S {",
        "    void go() {",
        "        u32 bad <- 10 / ZERO;",
        "    }",
        "}",
      ].join("\n"),
    );
    write("both.expected.error", "8:24 error[E0800]: Division by zero\n");

    const occupancy = await occupancyFor("051 E0800", [fixture]);
    expect([...occupancy!.cells.keys()]).toEqual([
      MatrixCell.key("scope-method", "same-file"),
    ]);
  });

  it("records a fixture with no diagnostic as context-not-derivable", async () => {
    const fixture = write(
      "positive.test.cnx",
      "// test-adr: 049\nu8 x <- 1;\n",
    );
    const occupancy = await occupancyFor("049", [fixture]);
    expect(occupancy!.cells.size).toBe(0);
    expect(occupancy!.fixturesWithoutContext).toEqual(["positive.test.cnx"]);
  });

  it("treats a synthetic 1:0 diagnostic as no position, not as line 1", async () => {
    // #1235: 13 codes report 1:0 as a placeholder. Resolving line 1 would
    // classify them by whatever declaration happens to start the file.
    // Line 1 must be a real DECLARATION for this to discriminate. With a
    // comment on line 1 the classifier returns null either way and the test
    // cannot tell whether the exclusion is doing anything.
    const fixture = write(
      "synthetic.test.cnx",
      "u32 leading <- 1;\n// test-adr: 070\nvoid go() {\n    u32 x <- 1;\n}\n",
    );
    write(
      "synthetic.expected.error",
      "1:0 Code generation failed: E0853: Cannot use 'return' inside critical section\n",
    );

    const occupancy = await occupancyFor("070", [fixture]);
    expect(occupancy!.cells.size).toBe(0);
    expect(occupancy!.fixturesWithoutContext).toEqual(["synthetic.test.cnx"]);
  });

  it("credits every ADR a fixture declares", async () => {
    const fixture = write(
      "multi.test.cnx",
      "// test-adr: 051, 013\nvoid go() {\n    u32 bad <- 1;\n}\n",
    );
    write("multi.expected.error", "3:14 error[E0800]: Division by zero\n");

    const report = await FixtureOccupancy.build([fixture], dir);
    // #1620: a coded diagnostic occupies its code's matrix in each ADR.
    expect([...report.keys()]).toEqual(["013 E0800", "051 E0800"]);
  });

  it("occupies a rule's matrix only from that rule's provenance (#1731 review)", async () => {
    // The copy into `g` is ADR-045's string-copy rule. It must fill that rule's
    // top-level-function cell and not the ADR's own: while occupancy was keyed
    // by ADR alone, it filled the declaration rules' cell as well.
    const fixture = write(
      "copy.test.cnx",
      '// test-adr: 045\nmut string<8> g <- "";\nvoid go() {\n    g <- "ab";\n}\n',
    );

    const built = await FixtureOccupancy.build([fixture], dir);
    expect([...built.get("045 string-copy")!.cells.keys()]).toEqual([
      MatrixCell.key("top-level-function", "same-file"),
    ]);
    expect([...(built.get("045")?.cells.keys() ?? [])]).not.toContain(
      MatrixCell.key("top-level-function", "same-file"),
    );
    expect(built.get("045")?.fixturesWithoutContext ?? []).toEqual([]);
  });
});
