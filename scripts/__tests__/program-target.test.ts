/**
 * Unit tests for ProgramTarget: it gives the target the transpiler settles.
 *
 * Every program is also transpiled, with the configuration the CLI builds for
 * the same arguments, and the two answers are compared. So a way to name a
 * target that only one of them reads fails here.
 */
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import Cli from "../../src/cli/Cli";
import TargetCatalogFile from "../../src/cli/TargetCatalogFile";
import Transpiler from "../../src/cli/Transpiler";
import Discover from "../../src/cnx/PARSE/1-Discover/Discover";
import NodeFileSystem from "../../src/cnx/PARSE/1-Discover/NodeFileSystem";
import TargetDescriptions from "../../src/cnx/PARSE/2-Parse/TargetDescriptions";
import type ITargetDescription from "../../src/cnx/types/ITargetDescription";
import ProgramTarget from "../ProgramTarget";
import TestPlace from "../runner/TestPlace";
import TargetMatrix from "../TargetMatrix";
import TranspilerEnvironment from "../utils/TranspilerEnvironment";

const HOST = TargetMatrix.HOST;
/** The include folder that the test runner gives every run of cnx's tests */
const SHARED = TestPlace.REPOSITORY.sharedInclude;
const CATALOG = TargetCatalogFile.targets(NodeFileSystem.instance);

/** `cortex-m0`'s platform facts, written as an inline description. */
const INLINE_CORTEX_M0 = TargetDescriptions.PLATFORM_FACTS.map(
  (fact) =>
    `#pragma ${fact} ${CATALOG.get("cortex-m0")![fact as keyof ITargetDescription]}`,
).join("\n");

/** Stands for the program's folder in a file's text. */
const ROOT = "<root>";

interface IProgram {
  readonly files: Readonly<Record<string, string>>;
  readonly option?: string;
  /** The target's name, and where it came from. */
  readonly expected: readonly [string, string];
}

const PROGRAMS: Readonly<Record<string, IProgram>> = {
  "names none, so the option decides": {
    files: { "main.test.cnx": "void main() { }" },
    option: HOST,
    expected: [HOST, "option"],
  },
  "names one in the entry": {
    files: { "main.test.cnx": "#pragma target cortex-m4\nvoid main() { }" },
    option: HOST,
    expected: ["cortex-m4", "pragma"],
  },
  "names one in a file it includes": {
    files: {
      "main.test.cnx": '#include "helper.cnx"\nvoid main() { }',
      "helper.cnx": "#pragma target atmega328p\nu32 shared <- 1;",
    },
    option: HOST,
    expected: ["atmega328p", "pragma"],
  },
  "names one in a file its include includes": {
    files: {
      "main.test.cnx": "#include <middle.cnx>\nvoid main() { }",
      "middle.cnx": '#include "deep/helper.cnx"\nu32 middle <- 1;',
      "deep/helper.cnx": "#pragma target cortex-m0\nu32 shared <- 1;",
    },
    option: HOST,
    expected: ["cortex-m0", "pragma"],
  },
  "describes one inline": {
    files: { "main.test.cnx": `${INLINE_CORTEX_M0}\nvoid main() { }` },
    option: HOST,
    expected: ["inline", "pragma"],
  },
  "only mentions one in a comment": {
    files: {
      "main.test.cnx":
        '// no pragma target here, and no "helper.cnx"\nvoid main() { }',
    },
    option: HOST,
    expected: [HOST, "option"],
  },
  "takes the board of its platformio.ini": {
    files: {
      "main.test.cnx": "void main() { }",
      "platformio.ini": "[env:teensy41]\nplatform = teensy\nboard = teensy41\n",
    },
    expected: ["teensy41", "platformio"],
  },
  "takes the target of its config file": {
    files: {
      "main.test.cnx": "void main() { }",
      "cnx.config.json": '{ "target": "cortex-m3" }',
    },
    expected: ["cortex-m3", "option"],
  },
  "names one in a file only its config file's folders hold": {
    files: {
      "main.test.cnx": "#include <elsewhere.cnx>\nvoid main() { }",
      "cnx.config.json": '{ "include": ["shared/**"] }',
      "shared/parts/elsewhere.cnx":
        "#pragma target cortex-m7\nu32 shared <- 1;",
    },
    option: HOST,
    expected: ["cortex-m7", "pragma"],
  },
  "names one in a file only its build's compile database leads to": {
    files: {
      "main.test.cnx": "#include <board.cnx>\nvoid main() { }",
      "cnx.config.json": '{ "compileCommands": "build/compile_commands.json" }',
      "build/compile_commands.json": JSON.stringify([
        {
          directory: ROOT,
          file: "main.c",
          arguments: ["gcc", `-I${ROOT}/sdk`, "-c", "main.c"],
        },
      ]),
      "main.c": "int main(void) { return 0; }",
      "sdk/board.cnx": "#pragma target cortex-m7\nu32 shared <- 1;",
    },
    option: HOST,
    expected: ["cortex-m7", "pragma"],
  },
};

describe("ProgramTarget", () => {
  let dir: string;
  const argv = process.argv;

  function write(files: Readonly<Record<string, string>>): string {
    for (const [name, text] of Object.entries(files)) {
      mkdirSync(dirname(join(dir, name)), { recursive: true });
      const placed = text.replaceAll(ROOT, dir);
      writeFileSync(join(dir, name), `${placed}\n`, "utf-8");
    }
    return join(dir, "main.test.cnx");
  }

  /** What a CLI run of `entry` with this option reports as its target. */
  async function reported(entry: string, option: string | undefined) {
    process.argv = ["node", "cnx", entry, "--no-cache"];
    if (option !== undefined) process.argv.push("--target", option);
    const config = Cli.run().config!;
    TranspilerEnvironment.enter();
    const run = await new Transpiler(
      { ...config, outDir: dirname(entry) },
      NodeFileSystem.instance,
    ).transpile({ kind: "files" });
    expect(run.errors).toEqual([]);
    return run.target;
  }

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "cnx-program-target-"));
    // A project root, so that nothing above the folder is read
    writeFileSync(join(dir, "package.json"), "{}\n", "utf-8");
  });

  afterEach(() => {
    process.argv = argv;
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    rmSync(dir, { recursive: true, force: true });
  });

  it.each(Object.entries(PROGRAMS))(
    "agrees with the transpiler on a program that %s",
    async (_what, { files, option, expected }) => {
      const entry = write(files);
      const [name, source] = expected;
      expect(ProgramTarget.of(entry, option, CATALOG, SHARED)).toMatchObject({
        name,
        source,
      });
      expect(await reported(entry, option)).toEqual({ name, source });
    },
  );

  // No file there names a target today. One that did would be missed in silence.
  it("looks in the folder that the test runner gives every run", () => {
    const discovery = vi.spyOn(Discover, "run");
    const entry = write({
      "main.test.cnx": "#include <helper-types.cnx>\nvoid main() { }",
    });
    ProgramTarget.of(entry, HOST, CATALOG, SHARED);
    const { graph } = discovery.mock.results[0].value;
    expect(graph.cnxFiles).toContainEqual(
      expect.objectContaining({
        path: join(SHARED, "helper-types.cnx"),
      }),
    );
  });

  it("gives a program the compiler of its target", () => {
    const entry = write({ "main.test.cnx": "#pragma target cortex-m4" });
    expect(
      ProgramTarget.compilerOf(entry, HOST, CATALOG, SHARED),
    ).toMatchObject({
      row: { name: "cortex-m4" },
      toolchain: { driverPrefix: "arm-none-eabi-" },
    });
  });

  // The description is in a file the entry only includes through another
  it("derives the compiler of a target the program describes inline", () => {
    const entry = write({
      "main.test.cnx": '#include "middle.cnx"\nvoid main() { }',
      "middle.cnx": '#include "deep/board.cnx"\nu32 middle <- 1;',
      "deep/board.cnx": `${INLINE_CORTEX_M0}\nu32 shared <- 1;`,
    });
    expect(
      ProgramTarget.compilerOf(entry, HOST, CATALOG, SHARED),
    ).toMatchObject({
      row: { ldrex_strex: false },
      toolchain: { driverPrefix: "arm-none-eabi-" },
    });
  });

  it("finds the include folders its project's config and database name", () => {
    const entry = write({
      "main.test.cnx": "void main() { }",
      "cnx.config.json": '{ "include": ["shared"] }',
      "shared/a.h": "int a(void);",
      "vendor/b.h": "int b(void);",
      "compile_commands.json": JSON.stringify([
        {
          directory: ROOT,
          file: "main.c",
          arguments: ["gcc", `-I${ROOT}/vendor`, "-c", "main.c"],
        },
      ]),
      "main.c": "int main(void) { return 0; }",
    });
    expect(ProgramTarget.projectIncludeDirs(dirname(entry))).toEqual([
      join(dir, "shared"),
      join(dir, "vendor"),
    ]);
  });

  // Generated files come from a CLI that the test runner starts without these,
  // so an answer that followed them would be another program's
  it("takes nothing from the developer's environment", () => {
    const entry = write({
      ...PROGRAMS["takes the board of its platformio.ini"].files,
      "cnx.config.json": '{ "include": ["~/sdk"] }',
      "home/sdk/a.h": "int a(void);",
      "compile_commands.json": JSON.stringify([
        {
          directory: ROOT,
          file: "main.c",
          arguments: ["gcc", `-I${ROOT}/vendor`, "-c", "main.c"],
        },
      ]),
      "main.c": "int main(void) { return 0; }",
      "vendor/b.h": "int b(void);",
    });
    const answers = () => ({
      target: ProgramTarget.of(entry, undefined, CATALOG, SHARED),
      includeDirs: ProgramTarget.projectIncludeDirs(dirname(entry)),
    });
    const expected = answers();
    expect(expected).toMatchObject({
      target: { name: "teensy41" },
      includeDirs: [join(dir, "vendor")],
    });

    vi.stubEnv("HOME", join(dir, "home"));
    vi.stubEnv("PLATFORMIO_DEFAULT_ENVS", "another");
    vi.stubEnv("CNX_CROSS_COMPILER", "/of/the/developer/arm-none-eabi-gcc");
    expect(answers()).toEqual(expected);
  });

  it("says why a program has no compiler", () => {
    const entry = write({ "main.test.cnx": "void main() { }" });
    expect(
      ProgramTarget.compilerOf(entry, undefined, CATALOG, SHARED),
    ).toContain("E0515");
  });

  it("says why a program has no target", () => {
    const entry = write({ "main.test.cnx": "void main() { }" });
    expect(ProgramTarget.of(entry, undefined, CATALOG, SHARED)).toContain(
      "E0515",
    );
  });

  it("says why a program has more than one", () => {
    const entry = write({
      "main.test.cnx":
        '#include "helper.cnx"\n#pragma target cortex-m4\nvoid main() { }',
      "helper.cnx": "#pragma target cortex-m0\nu32 shared <- 1;",
    });
    expect(ProgramTarget.of(entry, HOST, CATALOG, SHARED)).toContain("E0511");
  });

  it("says that there is no program to read", () => {
    expect(
      ProgramTarget.of(join(dir, "gone.test.cnx"), HOST, CATALOG, SHARED),
    ).toContain("gone.test.cnx");
  });
});
