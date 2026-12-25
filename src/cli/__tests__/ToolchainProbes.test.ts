/**
 * A process that builds many Transpilers asks each compiler about itself once,
 * and asks again when anything its answer depends on has changed. The compiler
 * here is a script that logs each question, run for real: what is asserted is
 * how many processes started, not how a mock was called.
 */
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import ToolchainProbes from "../ToolchainProbes";
import Transpiler from "../Transpiler";
import NodeFileSystem from "../../cnx/PARSE/1-Discover/NodeFileSystem";
import type IToolchain from "../../cnx/PARSE/2-Parse/preprocessor/types/IToolchain";
import type ITranspilerResult from "../types/ITranspilerResult";

const fs = NodeFileSystem.instance;

let dir: string;
let log: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "cnx-probes-"));
  log = join(dir, "asked.log");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  rmSync(dir, { recursive: true, force: true });
});

/** An executable script at `path`, last modified at `modified` seconds */
function script(path: string, body: string, modified = 1_000): void {
  writeFileSync(path, `#!/bin/sh\n${body}\n`);
  chmodSync(path, 0o755);
  utimesSync(path, modified, modified);
}

/** A compiler that logs each question and answers `version` and `/<version>/include` */
function compiler(path: string, version: string, modified?: number): void {
  script(
    path,
    [
      `echo "$*" >> "${log}"`,
      `if [ "$1" = "--version" ]; then echo "${version}"; exit 0; fi`,
      'echo "#include <...> search starts here:" >&2',
      `echo " /${version}/include" >&2`,
      'echo "End of search list." >&2',
    ].join("\n"),
    modified,
  );
}

/** Each question a compiler was asked, in order */
function asked(): string[] {
  return existsSync(log)
    ? readFileSync(log, "utf-8").trimEnd().split("\n")
    : [];
}

function toolchainAt(cc: string, flags: string[] = []): IToolchain {
  return { name: "cc", cc, cxx: cc, cpp: cc, isCrossCompiler: true, flags };
}

describe("ToolchainProbes", () => {
  let cc: string;
  let probes: ToolchainProbes;

  /** Both answers, as a Transpiler asks for them */
  function answers(flags: string[] = []): readonly unknown[] {
    return [
      probes.versionOf(cc),
      probes.defaultIncludePaths(toolchainAt(cc, flags)),
    ];
  }

  beforeEach(() => {
    cc = join(dir, "cc");
    compiler(cc, "one");
    probes = new ToolchainProbes(fs);
  });

  it("asks a compiler each question once", () => {
    const first = answers();

    expect(first).toEqual(["one", ["/one/include"]]);
    expect(answers()).toEqual(first);
    expect(asked()).toEqual(["--version", "-E -Wp,-v -"]);
  });

  it("shares nothing with another instance", () => {
    answers();
    new ToolchainProbes(fs).versionOf(cc);

    expect(asked()).toEqual(["--version", "-E -Wp,-v -", "--version"]);
  });

  it("asks again for other flags, which select other directories", () => {
    answers(["-mcpu=cortex-m7"]);
    answers(["-mcpu=cortex-m0"]);

    expect(asked()).toEqual([
      "--version",
      "-mcpu=cortex-m7 -E -Wp,-v -",
      "-mcpu=cortex-m0 -E -Wp,-v -",
    ]);
  });

  it("asks again when the environment changes, and not when it is as it was", () => {
    answers();
    vi.stubEnv("CPATH", "/added");
    answers();
    vi.unstubAllEnvs();
    answers();

    expect(asked()).toHaveLength(4);
  });

  it("asks again from another working directory, which a relative CPATH entry is read from", () => {
    answers();
    vi.spyOn(process, "cwd").mockReturnValue(dir);
    answers();

    expect(asked()).toHaveLength(4);
  });

  it("asks a compiler that was replaced", () => {
    answers();
    compiler(cc, "two", 2_000);

    expect(answers()).toEqual(["two", ["/two/include"]]);
  });

  it("asks when a link leads to another compiler, even one as old", () => {
    compiler(join(dir, "cc-13"), "thirteen");
    compiler(join(dir, "cc-14"), "fourteen");
    unlinkSync(cc);
    symlinkSync("cc-13", cc);
    expect(answers()).toEqual(["thirteen", ["/thirteen/include"]]);

    unlinkSync(cc);
    symlinkSync("cc-14", cc);

    expect(answers()).toEqual(["fourteen", ["/fourteen/include"]]);
  });

  it("asks when the compiler a wrapper runs is replaced", () => {
    // ccache: a link named for the compiler, first on the PATH, whose own
    // file stays as it is when the compiler it runs is upgraded
    const wrappers = join(dir, "wrappers");
    const compilers = join(dir, "compilers");
    mkdirSync(wrappers);
    mkdirSync(compilers);
    const wrapped = join(compilers, "gcc");
    cc = join(wrappers, "gcc");
    script(cc, `exec "${wrapped}" "$@"`);
    compiler(wrapped, "one");
    vi.stubEnv("PATH", [wrappers, compilers].join(delimiter));
    expect(answers()).toEqual(["one", ["/one/include"]]);

    compiler(wrapped, "two", 2_000);

    expect(answers()).toEqual(["two", ["/two/include"]]);
  });

  it("does not remember a compiler that failed to answer", () => {
    // Only what the script reads changes, so its file, path and environment
    // all still match: remembering the failure is the one way to miss it.
    const works = join(dir, "works");
    script(
      cc,
      `[ -e "${works}" ] || exit 1\n${[
        'if [ "$1" = "--version" ]; then echo mended; exit 0; fi',
        'echo "#include <...> search starts here:" >&2',
        'echo " /mended/include" >&2',
        'echo "End of search list." >&2',
      ].join("\n")}`,
    );
    expect(answers()).toEqual([undefined, []]);

    writeFileSync(works, "");

    expect(answers()).toEqual(["mended", ["/mended/include"]]);
  });

  it("does not remember a compiler that was not there", () => {
    unlinkSync(cc);
    expect(answers()).toEqual([undefined, []]);

    compiler(cc, "one");

    expect(answers()).toEqual(["one", ["/one/include"]]);
  });

  it("gives each caller its own list", () => {
    const toolchain = toolchainAt(cc);
    probes.defaultIncludePaths(toolchain).push("/first");
    probes.defaultIncludePaths(toolchain).push("/second");

    expect(probes.defaultIncludePaths(toolchain)).toEqual(["/one/include"]);
  });
});

describe("a Transpiler's compiler probes", () => {
  /** Where the script finds the real one: not itself, whatever PATH it is given */
  const machinePath = process.env.PATH;
  let bin: string;

  /** The host's gcc behind a script that logs its two probes, first on the PATH */
  function install(version: string, modified: number): void {
    script(
      join(bin, "gcc"),
      [
        `case "$*" in *--version*|*-Wp,-v*) echo "$*" >> "${log}";; esac`,
        `if [ "$1" = "--version" ]; then echo "${version}"; exit 0; fi`,
        `PATH="${machinePath}" exec gcc "$@"`,
      ].join("\n"),
      modified,
    );
  }

  function transpiler(probes?: ToolchainProbes): Transpiler {
    return new Transpiler(
      {
        input: join(dir, "main.cnx"),
        outDir: dir,
        target: "host",
        noCache: true,
      },
      fs,
      probes,
    );
  }

  function transpile(on: Transpiler): Promise<ITranspilerResult> {
    return on.transpile({
      kind: "source",
      source: '#include "sensor.h"\nu32 count <- 0;\n',
      sourcePath: join(dir, "main.cnx"),
    });
  }

  beforeEach(() => {
    bin = join(dir, "bin");
    mkdirSync(bin);
    writeFileSync(join(dir, "sensor.h"), "int sensor_read(void);\n");
  });

  it("are asked once for every Transpiler handed the same probes", async () => {
    install("one", 1_000);
    vi.stubEnv("PATH", [bin, process.env.PATH].join(delimiter));
    const probes = new ToolchainProbes(fs);

    const first = await transpile(transpiler(probes));
    const second = await transpile(transpiler(probes));

    expect([first.success, second.success]).toEqual([true, true]);
    expect(asked()).toEqual(["--version", "-E -Wp,-v -"]);
  });

  it("are asked by each Transpiler handed none", async () => {
    install("one", 1_000);
    vi.stubEnv("PATH", [bin, process.env.PATH].join(delimiter));

    await transpile(transpiler());
    await transpile(transpiler());

    expect(asked()).toHaveLength(4);
  });

  it("are asked again by one long-lived Transpiler only when the compiler is replaced", async () => {
    install("one", 1_000);
    vi.stubEnv("PATH", [bin, process.env.PATH].join(delimiter));
    const served = transpiler();

    await transpile(served);
    await transpile(served);
    expect(asked()).toHaveLength(2);

    install("two", 2_000);
    await transpile(served);
    expect(asked()).toHaveLength(4);
  });

  it("find a compiler installed after a long-lived Transpiler first looked", async () => {
    vi.stubEnv("PATH", bin);
    // No build tool's folder may offer a compiler the PATH does not
    vi.stubEnv("HOME", dir);
    const served = transpiler();
    const before = await transpile(served);
    expect(before.success).toBe(false);
    expect(before.errors[0]?.message).toContain("E0516");

    install("one", 1_000);

    expect((await transpile(served)).errors).toEqual([]);
  });
});
