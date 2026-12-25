/**
 * A process that builds many Transpilers asks each compiler about itself once,
 * and asks again when anything its answer depends on has changed.
 */
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  statSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import StubCompilers from "./StubCompilers";
import ToolchainProbes from "../ToolchainProbes";
import Transpiler from "../Transpiler";
import NodeFileSystem from "../../cnx/PARSE/1-Discover/NodeFileSystem";
import type IToolchain from "../../cnx/PARSE/2-Parse/preprocessor/types/IToolchain";
import type ITranspilerResult from "../types/ITranspilerResult";

const fs = NodeFileSystem.instance;

let dir: string;
let stubs: StubCompilers;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "cnx-probes-"));
  stubs = new StubCompilers(dir);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  rmSync(dir, { recursive: true, force: true });
});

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
    stubs.answering(cc, "one");
    probes = new ToolchainProbes(fs);
  });

  it("asks a compiler each question once", () => {
    const first = answers();

    expect(first).toEqual(["one", ["/one/include"]]);
    expect(answers()).toEqual(first);
    expect(stubs.asked()).toEqual(["--version", "-E -Wp,-v -"]);
  });

  it("shares nothing with another instance", () => {
    answers();
    new ToolchainProbes(fs).versionOf(cc);

    expect(stubs.asked()).toEqual(["--version", "-E -Wp,-v -", "--version"]);
  });

  it("asks again for other flags, which select other directories", () => {
    answers(["-mcpu=cortex-m7"]);
    answers(["-mcpu=cortex-m0"]);

    expect(stubs.asked()).toEqual([
      "--version",
      "-mcpu=cortex-m7 -E -Wp,-v -",
      "-mcpu=cortex-m0 -E -Wp,-v -",
    ]);
  });

  it("asks again when the environment changes, and not when it is as it was", () => {
    answers();
    vi.stubEnv("C_INCLUDE_PATH", "/added");
    answers();
    vi.unstubAllEnvs();
    answers();

    expect(stubs.asked()).toHaveLength(4);
  });

  it("asks again from another working directory, which a relative C_INCLUDE_PATH entry is read from", () => {
    answers();
    vi.spyOn(process, "cwd").mockReturnValue(dir);
    answers();

    expect(stubs.asked()).toHaveLength(4);
  });

  it("asks a compiler that was replaced", () => {
    answers();
    stubs.answering(cc, "two", 2_000);

    expect(answers()).toEqual(["two", ["/two/include"]]);
  });

  it("asks a compiler that was replaced by one as old", () => {
    answers();
    stubs.answering(cc, "two");

    expect(answers()).toEqual(["two", ["/two/include"]]);
  });

  it("asks a compiler that was replaced on a disk that keeps no change times", () => {
    vi.spyOn(fs, "stat").mockImplementation((path) => ({
      mtimeMs: statSync(path).mtimeMs,
      ctimeMs: 0,
    }));
    answers();
    stubs.answering(cc, "two", 2_000);

    expect(answers()).toEqual(["two", ["/two/include"]]);
  });

  it("asks a compiler that was replaced while it answered", () => {
    const newer = join(dir, "newer");
    stubs.answering(newer, "two", 2_000);
    StubCompilers.script(cc, [`mv "${newer}" "$0"`, "echo one"]);

    expect(probes.versionOf(cc)).toBe("one");
    expect(probes.versionOf(cc)).toBe("two");
  });

  it("asks when a link leads to another compiler, even one as old", () => {
    stubs.answering(join(dir, "cc-13"), "thirteen");
    stubs.answering(join(dir, "cc-14"), "fourteen");
    unlinkSync(cc);
    symlinkSync("cc-13", cc);
    expect(answers()).toEqual(["thirteen", ["/thirteen/include"]]);

    unlinkSync(cc);
    symlinkSync("cc-14", cc);

    expect(answers()).toEqual(["fourteen", ["/fourteen/include"]]);
  });

  it("asks when the compiler under ccache is replaced", () => {
    // As Debian installs it: a link to ccache, named for the compiler and
    // first on the PATH. ccache's own file stays as it is when the compiler
    // it runs is upgraded.
    const links = join(dir, "links");
    const compilers = join(dir, "compilers");
    mkdirSync(links);
    mkdirSync(compilers);
    const underneath = join(compilers, "gcc");
    StubCompilers.script(join(dir, "ccache"), [`exec "${underneath}" "$@"`]);
    cc = join(links, "gcc");
    symlinkSync(join("..", "ccache"), cc);
    stubs.answering(underneath, "one");
    vi.stubEnv("PATH", [links, compilers].join(delimiter));
    vi.stubEnv("CCACHE_PATH", "");
    expect(answers()).toEqual(["one", ["/one/include"]]);
    expect(answers()).toEqual(["one", ["/one/include"]]);
    expect(stubs.asked()).toHaveLength(2);

    stubs.answering(underneath, "two", 2_000);

    expect(answers()).toEqual(["two", ["/two/include"]]);
  });

  it("does not remember a compiler that failed to answer", () => {
    // Only what the script reads changes, so its file, path and environment
    // all still match: remembering the failure is the one way to miss it.
    const works = join(dir, "works");
    const mended = join(dir, "mended");
    stubs.answering(mended, "mended");
    StubCompilers.script(cc, [
      `[ -e "${works}" ] || exit 1`,
      `exec "${mended}" "$@"`,
    ]);
    expect(answers()).toEqual([undefined, []]);

    writeFileSync(works, "");

    expect(answers()).toEqual(["mended", ["/mended/include"]]);
  });

  it("does not remember a compiler that was not there", () => {
    unlinkSync(cc);
    expect(answers()).toEqual([undefined, []]);

    stubs.answering(cc, "one");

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
  let bin: string;

  /** The machine's gcc, logging its two probes, in the directory first on the PATH */
  function install(version: string, modified: number): void {
    stubs.aroundGcc(join(bin, "gcc"), version, modified);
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

  /** The same, by a compiler that must work: a count of questions proves nothing about one that fails */
  async function transpiled(on: Transpiler): Promise<void> {
    expect((await transpile(on)).errors).toEqual([]);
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

    await transpiled(transpiler(probes));
    await transpiled(transpiler(probes));

    expect(stubs.asked()).toEqual(["--version", "-E -Wp,-v -"]);
  });

  it("are asked by each Transpiler handed none", async () => {
    install("one", 1_000);
    vi.stubEnv("PATH", [bin, process.env.PATH].join(delimiter));

    await transpiled(transpiler());
    await transpiled(transpiler());

    expect(stubs.asked()).toHaveLength(4);
  });

  it("are asked again by one long-lived Transpiler only when the compiler is replaced", async () => {
    install("one", 1_000);
    vi.stubEnv("PATH", [bin, process.env.PATH].join(delimiter));
    const served = transpiler();

    await transpiled(served);
    await transpiled(served);
    expect(stubs.asked()).toHaveLength(2);

    install("two", 2_000);
    await transpiled(served);
    expect(stubs.asked()).toHaveLength(4);
  });

  it("leave a long-lived Transpiler the preprocessor it has while the compiler is the same", async () => {
    // Reading this header, a preprocessor asks a third question and keeps the
    // answer itself: a new one every run would ask it every run
    writeFileSync(
      join(dir, "sensor.h"),
      '#include "nowhere.h"\nint sensor_read(void);\n',
    );
    install("one", 1_000);
    vi.stubEnv("PATH", [bin, process.env.PATH].join(delimiter));
    const served = transpiler();

    await transpiled(served);
    await transpiled(served);

    expect(stubs.asked()).toEqual([
      "--version",
      "-E -Wp,-v -",
      StubCompilers.OPENED_PATHS,
    ]);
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

    await transpiled(served);
  });
});
