/**
 * #1668 (T4): the target matrix's rules, each with the case that must stay
 * silent beside the one that must fire.
 */
import { describe, expect, it, vi } from "vitest";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import TargetMatrix from "../TargetMatrix";
import TestUtils from "../test-utils";
import MockFileSystem from "../../src/cli/__tests__/MockFileSystem";
import TargetCatalogFile from "../../src/cli/TargetCatalogFile";
import NodeFileSystem from "../../src/cnx/PARSE/1-Discover/NodeFileSystem";
import type ITargetDescription from "../../src/cnx/types/ITargetDescription";
import type TResolvedTarget from "../../src/cnx/types/TResolvedTarget";
import type IGccToolchain from "../../src/cnx/utils/types/IGccToolchain";
import TargetToolchain from "../../src/cnx/utils/TargetToolchain";

const gccAvailable = spawnSync("gcc", ["--version"]).status === 0;
const matrix = new TargetMatrix(NodeFileSystem.instance);
/** The build machine's row, which the catalog holds under its own name too */
const host = TargetCatalogFile.targets(NodeFileSystem.instance).get("host")!;

describe("TargetMatrix", () => {
  it("reads the catalog once, through the port it is made with", () => {
    const port = new MockFileSystem();
    const read = vi.spyOn(port, "readFile");
    const asked = new TargetMatrix(port);

    asked.toolchainFor(TargetMatrix.HOST);
    asked.toolchainFor("avr");
    asked.cellOf("avr");
    asked.preflight(() => ({ valid: true }));

    expect(read).toHaveBeenCalledTimes(1);
  });
});

describe("TargetMatrix.toolchainFor", () => {
  it("gives each cross target its GCC", () => {
    expect(matrix.toolchainFor("cortex-m4")).toMatchObject({
      driverPrefix: "arm-none-eabi-",
    });
    expect(matrix.toolchainFor("atmega328p")).toMatchObject({
      driverPrefix: "avr-",
    });
  });

  it("names why an inline description has no toolchain", () => {
    // The transpiler reports an inline description as `inline`, which is not
    // a catalog name, so nothing here can know its compiler
    expect(matrix.toolchainFor("inline")).toBe(
      "'inline' is not a catalog target, so no toolchain is known for it",
    );
  });
});

// #1760 review ruling, 2026-09-28: "Derive a toolchain" -- an inline
// description compiles with the toolchain of the catalog row sharing its
// platform facts
describe("TargetMatrix.compilerFor", () => {
  const catalog = TargetCatalogFile.targets(NodeFileSystem.instance);

  /** A settled target: a catalog name, or `facts` described inline. */
  function settled(
    name: string,
    description: ITargetDescription = catalog.get(name)!,
  ): TResolvedTarget {
    return {
      kind: "resolved",
      name,
      source: "pragma",
      description,
      isBuildMachine: false,
    };
  }

  it("gives an inline description the catalog row with the same facts", () => {
    const { basepri, ldrex_strex } = catalog.get("cortex-m0")!;
    expect({ basepri, ldrex_strex }).toEqual({
      basepri: false,
      ldrex_strex: false,
    });
    const description = {
      ...catalog.get("cortex-m0")!,
      name: "inline",
      toolchain_triple: undefined,
      toolchain_cpu: undefined,
    };
    expect(
      TargetMatrix.compilerFor(settled("inline", description), catalog),
    ).toMatchObject({
      row: { basepri: false, ldrex_strex: false },
      toolchain: { driverPrefix: "arm-none-eabi-" },
    });
  });

  it("gives an inline LDREX without BASEPRI the Cortex-M23 row", () => {
    // ARMv8-M Baseline: LDREX/STREX, no BASEPRI
    const description = {
      ...catalog.get("cortex-m0")!,
      name: "inline",
      ldrex_strex: true,
    };
    expect(
      TargetMatrix.compilerFor(settled("inline", description), catalog),
    ).toMatchObject({
      row: { name: "cortex-m23", basepri: false, ldrex_strex: true },
      toolchain: {
        driverPrefix: "arm-none-eabi-",
        archFlags: ["-mthumb", "-mcpu=cortex-m23"],
      },
    });
  });

  it("names none when no catalog row shares an inline description's facts", () => {
    // No catalog row combines BASEPRI with no LDREX/STREX
    const description = {
      ...catalog.get("cortex-m0")!,
      name: "inline",
      ldrex_strex: false,
      basepri: true,
    };
    expect(
      TargetMatrix.compilerFor(settled("inline", description), catalog),
    ).toBe(
      "no catalog row with a toolchain has the inline description's platform facts",
    );
  });

  // cortex-m0 and cortex-m0+ have the same facts, and each names its own part
  it.each([
    ["cortex-m0", "-mcpu=cortex-m0"],
    ["cortex-m0+", "-mcpu=cortex-m0plus"],
  ])("gives %s its own row, not one with equal facts", (name, flag) => {
    expect(TargetMatrix.compilerFor(settled(name), catalog)).toMatchObject({
      row: { name },
      toolchain: { archFlags: expect.arrayContaining([flag]) },
    });
  });

  it("names none for a row that names no toolchain", () => {
    expect(TargetMatrix.compilerFor(settled("esp32c5"), catalog)).toBe(
      "target 'esp32c5' names no toolchain",
    );
  });
});

describe("TargetMatrix.cmsisArguments", () => {
  it("configures the vendored header for a Cortex target", () => {
    const toolchain = matrix.toolchainFor("cortex-m7") as IGccToolchain;
    const [flag, folder, ...rest] = TargetMatrix.cmsisArguments(toolchain);
    expect(flag).toBe("-I");
    expect(existsSync(join(folder!, "cmsis_gcc.h"))).toBe(true);
    expect(rest).toEqual(["-D__PROGRAM_START"]);
  });

  it("gives a target without CMSIS nothing", () => {
    const toolchain = matrix.toolchainFor("atmega328p") as IGccToolchain;
    expect(TargetMatrix.cmsisArguments(toolchain)).toEqual([]);
  });
});

describe("TargetMatrix.cellOf", () => {
  it.each([
    { target: "host", cell: "host", why: "the build machine" },
    { target: host.name, cell: "host", why: "its row's own name" },
    { target: "cortex-m7", cell: "cortex-m7", why: "another row" },
    { target: "teensy41", cell: "cortex-m7", why: "an alias of that row" },
    { target: "inline", cell: undefined, why: "a description has no name" },
  ])("takes $target for the cell $cell: $why", ({ target, cell }) => {
    expect(matrix.cellOf(target)).toBe(cell);
  });
});

describe("TargetMatrix.preflight", () => {
  it("probes each cross target's library in both modes, and every catalog row's model", () => {
    const libraries: string[] = [];
    const models: string[] = [];
    const problems = matrix.preflight((unit, mode, toolchain) => {
      const probe = `${toolchain.driverPrefix}${mode}`;
      (basename(unit).startsWith("model-") ? models : libraries).push(probe);
      return { valid: true };
    });
    expect(problems).toEqual([]);
    expect(libraries.sort()).toEqual([
      "arm-none-eabi-c",
      "arm-none-eabi-cpp",
      "avr-c",
      "avr-cpp",
    ]);
    // one C probe per row that names a toolchain
    expect(models).toHaveLength(matrix.catalogRows().length);
  });

  it("reports each probe whose compile fails, by target and mode", () => {
    const problems = matrix.preflight(
      (_unit, _mode, toolchain: IGccToolchain) =>
        toolchain.driverPrefix === "avr-"
          ? { valid: false, message: "avr-gcc: not found" }
          : { valid: true },
    );
    expect(problems).toEqual([
      "atmega328p (c): avr-gcc: not found",
      "atmega328p (cpp): avr-gcc: not found",
      "catalog row 'atmega328p' disagrees with its compiler: avr-gcc: not found",
    ]);
  });

  // A machine the catalog has no row for has no host cell at all -- a
  // missing fact to report once, not a failure per fixture.
  it("reports the machine no row describes, once, naming it", () => {
    const problems = matrix.preflight(
      (_unit, _mode, _toolchain) => ({ valid: true }),
      "darwin-arm64",
    );
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("no catalog row describes 'darwin-arm64'");
    expect(problems[0]).toContain("host_platforms are");
  });

  it("asks nothing of a machine the catalog does name", () => {
    expect(TargetMatrix.hostRowProblems(matrix.allRows(), "linux-x64")).toEqual(
      [],
    );
    expect(TargetMatrix.hostRowProblems([], "linux-x64")).toEqual([
      expect.stringContaining("host_platforms are none"),
    ]);
  });
});

describe("TargetMatrix.catalogRows", () => {
  it("lists each row with a toolchain once, and skips one without", () => {
    const names = matrix.catalogRows().map((row) => row.name);
    // The build machine's row, under its own name (ADR-049)
    expect(names).toContain(host.name);
    expect(names).toContain("cortex-m0+");
    expect(names).toContain("cortex-m23");
    expect(names).toContain("atmega328p");
    // `avr` and `arduino-uno` are aliases of the atmega328p row
    expect(names.filter((name) => name === "atmega328p")).toHaveLength(1);
    expect(names).not.toContain("esp32");
  });
});

describe.skipIf(!gccAvailable)("TargetMatrix.modelProbeSource", () => {
  function compilesOnHost(source: string): boolean {
    const dir = mkdtempSync(join(tmpdir(), "cnx-model-"));
    try {
      const probe = join(dir, "model.c");
      writeFileSync(probe, source);
      return TestUtils.compileTranslationUnit(
        probe,
        dir,
        process.cwd(),
        "c",
        TargetToolchain.BUILD_MACHINE,
        false,
      ).valid;
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }

  it("compiles for the host row, whose facts are this machine's", () => {
    expect(compilesOnHost(TargetMatrix.modelProbeSource(host))).toBe(true);
  });

  it("fails for a host row that claims an interrupt mask (#1789)", () => {
    expect(
      compilesOnHost(
        TargetMatrix.modelProbeSource({ ...host, interrupt_mask: true }),
      ),
    ).toBe(false);
  });

  it("fails for a host row that claims a 32-bit long", () => {
    expect(
      compilesOnHost(TargetMatrix.modelProbeSource({ ...host, long_bits: 32 })),
    ).toBe(false);
  });
});

describe("TestUtils.targetXfails", () => {
  it("reads a marker's target, resolving an alias, and its issue", () => {
    expect(
      TestUtils.targetXfails(
        "// test-execution\n// test-target-xfail: avr #1147\nu8 x <- 1;\n",
        matrix,
      ),
    ).toEqual([{ target: "atmega328p", issue: 1147 }]);
  });

  it("reads nothing from a fixture with no marker", () => {
    expect(
      TestUtils.targetXfails("// test-execution\nu8 x <- 1;\n", matrix),
    ).toEqual([]);
  });

  it("reads several targets, one mode, and the issue", () => {
    expect(
      TestUtils.targetXfails(
        "// test-target-xfail: host cortex-m4 cpp #1062\n",
        matrix,
      ),
    ).toEqual([
      { target: "host", mode: "cpp", issue: 1062 },
      { target: "cortex-m4", mode: "cpp", issue: 1062 },
    ]);
  });

  it.each([
    ["avr", "no issue"],
    ["#1147", "no target"],
    ["avr c cpp #1147", "two modes"],
    ["cpp #1147", "a mode and no target"],
  ])("rejects `%s` (%s)", (argument) => {
    expect(
      TestUtils.targetXfails(`// test-target-xfail: ${argument}\n`, matrix),
    ).toBe(
      `\`// test-target-xfail: ${argument}\` must name targets, an optional mode, an issue and an optional quoted failure text, e.g. \`// test-target-xfail: avr cpp #1234 "shift count"\``,
    );
  });

  // #1760 second review: a quoted text is the failure the cell must show
  it("reads a quoted failure text after the issue", () => {
    expect(
      TestUtils.targetXfails(
        '// test-target-xfail: host cortex-m7 #1062 "integer constant is so large"\n',
        matrix,
      ),
    ).toEqual([
      {
        target: "host",
        mode: undefined,
        issue: 1062,
        expect: "integer constant is so large",
      },
      {
        target: "cortex-m7",
        mode: undefined,
        issue: 1062,
        expect: "integer constant is so large",
      },
    ]);
  });

  it("rejects a marker naming a target the catalog does not have", () => {
    expect(
      TestUtils.targetXfails("// test-target-xfail: z80 #1\n", matrix),
    ).toBe(
      "`// test-target-xfail: z80 #1` names 'z80', which is not a catalog target",
    );
  });
});

describe("TestUtils.settleCell", () => {
  const avr = [{ target: "atmega328p", issue: 1147 }];

  // #1760 second review: an expected failure absorbed ANY failure
  it("takes a quoted failure as expected only when the cell shows it", () => {
    const quoted = [
      { target: "atmega328p", issue: 1147, expect: "SREG undeclared" },
    ];
    expect(
      TestUtils.settleCell(
        "atmega328p",
        "c",
        "error: SREG undeclared here",
        "compiled",
        quoted,
        matrix,
      ).outcome,
    ).toBe("xfail");
    expect(
      TestUtils.settleCell(
        "atmega328p",
        "c",
        "transpile crashed",
        "compiled",
        quoted,
        matrix,
      ),
    ).toEqual({
      target: "atmega328p",
      mode: "c",
      outcome: "failed",
      detail:
        '`// test-target-xfail` expects atmega328p to fail with "SREG undeclared" (#1147), and it failed otherwise: transpile crashed',
    });
  });

  it("passes an unmarked cell that compiled", () => {
    expect(
      TestUtils.settleCell("cortex-m4", "c", null, "compiled", avr, matrix),
    ).toEqual({ target: "cortex-m4", mode: "c", outcome: "compiled" });
  });

  it("fails an unmarked cell that did not compile", () => {
    expect(
      TestUtils.settleCell(
        "cortex-m4",
        "c",
        "it broke",
        "compiled",
        avr,
        matrix,
      ),
    ).toEqual({
      target: "cortex-m4",
      mode: "c",
      outcome: "failed",
      detail: "it broke",
    });
  });

  it("expects a marked cell to fail, naming its issue", () => {
    expect(
      TestUtils.settleCell(
        "atmega328p",
        "c",
        "SREG undeclared",
        "compiled",
        avr,
        matrix,
      ),
    ).toEqual({
      target: "atmega328p",
      mode: "c",
      outcome: "xfail",
      detail: "#1147: SREG undeclared",
    });
  });

  it("applies a mode-qualified marker to that mode's cell alone", () => {
    const cppOnly = [
      { target: "atmega328p", mode: "cpp" as const, issue: 1710 },
    ];
    expect(
      TestUtils.settleCell(
        "atmega328p",
        "cpp",
        "narrowing",
        "compiled",
        cppOnly,
        matrix,
      ).outcome,
    ).toBe("xfail");
    expect(
      TestUtils.settleCell(
        "atmega328p",
        "c",
        "narrowing",
        "compiled",
        cppOnly,
        matrix,
      ).outcome,
    ).toBe("failed");
  });

  it("fails a marked cell that passed, so a marker cannot outlive its bug", () => {
    expect(
      TestUtils.settleCell("atmega328p", "cpp", null, "compiled", avr, matrix),
    ).toMatchObject({ outcome: "failed" });
  });
});

describe("TestUtils.targetProblem", () => {
  const pinned = "#pragma target cortex-m7\nvoid main() {}\n";

  it("reports a run named other than the fixture's pin, even its alias", () => {
    // teensy41 is an alias of cortex-m7: comparing catalog rows called them
    // one target, while the run printed a name the fixture never asked for
    expect(
      TestUtils.targetProblem(pinned, { name: "teensy41", source: "pragma" }),
    ).toBe(
      "ran for target 'teensy41' (pragma), but the fixture pins 'cortex-m7'",
    );
  });

  it("accepts a run named as the fixture pins it", () => {
    expect(
      TestUtils.targetProblem(pinned, { name: "cortex-m7", source: "pragma" }),
    ).toBeNull();
  });
});
