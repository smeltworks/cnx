/**
 * A process that builds many Transpilers asks each compiler about itself once,
 * and asks again when anything its answer depends on has changed.
 */
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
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

  it("remembers whether a compiler takes the flag that keeps the path it opened", () => {
    const flag = "-fno-canonical-system-headers";
    // clang's driver rejects the flag, naming it
    const clang = join(dir, "clang");
    StubCompilers.script(clang, [
      `echo refused >> "${dir}/refused"`,
      `echo "clang: error: unknown argument: '$1'" >&2`,
      "exit 1",
    ]);

    for (let asked = 0; asked < 2; asked++) {
      expect(probes.openedPathFlags(toolchainAt(cc), null)).toEqual([flag]);
      expect(probes.openedPathFlags(toolchainAt(clang), null)).toEqual([]);
    }

    expect(stubs.asked()).toEqual([StubCompilers.OPENED_PATHS]);
    expect(readFileSync(join(dir, "refused"), "utf-8")).toBe("refused\n");
  });

  it.each([
    ["every question", "true"],
    ["this question alone", `[ "$*" = "${StubCompilers.OPENED_PATHS}" ]`],
  ])("asks about that flag again after a compiler failed %s", (_, fails) => {
    const works = join(dir, "works");
    const mended = join(dir, "mended");
    stubs.answering(mended, "mended");
    StubCompilers.script(cc, [
      `if [ ! -e "${works}" ] && ${fails}; then exit 1; fi`,
      `exec "${mended}" "$@"`,
    ]);
    expect(probes.openedPathFlags(toolchainAt(cc), null)).toBeNull();

    writeFileSync(works, "");

    expect(probes.openedPathFlags(toolchainAt(cc), null)).toEqual([
      "-fno-canonical-system-headers",
    ]);
  });

  it("remembers that answer for the directory the compiler ran in", () => {
    // A wrapper that chooses the compiler by the directory it is started in
    const taking = join(dir, "taking");
    const refusing = join(dir, "refusing");
    mkdirSync(taking);
    mkdirSync(refusing);
    StubCompilers.script(cc, [
      `echo "$(basename "$(pwd -P)")" >> "${dir}/ran-in"`,
      `[ "$(basename "$(pwd -P)")" = taking ] && exit 0`,
      `echo "clang: error: unknown argument: '$1'" >&2`,
      "exit 1",
    ]);
    const askers = [
      (directory: string) => probes.openedPathFlags(toolchainAt(cc), directory),
      probes.forRun(toolchainAt(cc)).openedPathFlags,
    ];

    for (const ask of askers) {
      expect(ask(taking)).toEqual(["-fno-canonical-system-headers"]);
      expect(ask(refusing)).toEqual([]);
      expect(ask(taking)).toEqual(["-fno-canonical-system-headers"]);
    }

    expect(readFileSync(join(dir, "ran-in"), "utf-8")).toBe(
      "taking\nrefusing\n",
    );
  });

  it("starts nothing for a run until the run asks, and gives it one answer", () => {
    const run = probes.forRun(toolchainAt(cc));
    expect(stubs.asked()).toEqual([]);

    expect(run.version()).toBe("one");
    stubs.answering(cc, "two", 2_000);

    expect(run.version()).toBe("one");
    expect(run.defaultIncludePaths()).toEqual(["/two/include"]);
    expect(probes.forRun(toolchainAt(cc)).version()).toBe("two");
  });

  it("gives each caller its own list", () => {
    const toolchain = toolchainAt(cc);
    probes.defaultIncludePaths(toolchain).push("/first");
    probes.defaultIncludePaths(toolchain).push("/second");

    expect(probes.defaultIncludePaths(toolchain)).toEqual(["/one/include"]);
  });
});

describe("a Transpiler's compiler probes", () => {
  const { OPENED_PATHS, SEARCH_LIST } = StubCompilers;
  const VERSION = "--version";
  const READS_A_HEADER = '#include "sensor.h"\nu32 count <- 0;\n';
  const READS_NONE = "u32 count <- 0;\n";

  let bin: string;

  /** The machine's gcc, logging what it is asked, in the directory first on the PATH */
  function install(version: string, modified: number, refused?: string): void {
    stubs.aroundGcc(join(bin, "gcc"), version, modified, refused);
    vi.stubEnv("PATH", [bin, process.env.PATH].join(delimiter));
  }

  /** The machine as one with no compiler but what `dir` holds, on the PATH or in a build tool's folder */
  function withoutCompilers(): void {
    vi.stubEnv("PATH", bin);
    vi.stubEnv("HOME", dir);
    for (const folder of [
      "PLATFORMIO_CORE_DIR",
      "ARDUINO_DIRECTORIES_DATA",
      "IDF_TOOLS_PATH",
    ]) {
      vi.stubEnv(folder, join(dir, folder));
    }
  }

  /** One that keeps the runs it makes in `dir`'s cache, unless `noCache` */
  function transpiler(
    probes?: ToolchainProbes,
    noCache: boolean = false,
  ): Transpiler {
    return new Transpiler(
      { input: join(dir, "main.cnx"), outDir: dir, target: "host", noCache },
      fs,
      probes,
    );
  }

  function transpile(
    on: Transpiler,
    source = READS_A_HEADER,
  ): Promise<ITranspilerResult> {
    return on.transpile({
      kind: "source",
      source,
      sourcePath: join(dir, "main.cnx"),
    });
  }

  /** The same, by a compiler that must work: a count of questions proves nothing about one that fails */
  async function transpiled(on: Transpiler, source?: string): Promise<void> {
    expect((await transpile(on, source)).errors).toEqual([]);
  }

  beforeEach(() => {
    bin = join(dir, "bin");
    mkdirSync(bin);
    // It marks a project's root, which is where a cache is kept
    writeFileSync(join(dir, "package.json"), "{}\n");
    writeFileSync(join(dir, "sensor.h"), "int sensor_read(void);\n");
  });

  it.each([
    { where: "with a cache", noCache: false },
    { where: "with none", noCache: true },
  ])(
    "start no compiler for a program that includes no header, $where",
    async ({ noCache }) => {
      // Unlike `install`'s, this one logs whatever it is run for
      stubs.answering(join(bin, "gcc"), "one");
      vi.stubEnv("PATH", [bin, process.env.PATH].join(delimiter));

      await transpiled(transpiler(undefined, noCache), READS_NONE);

      expect(stubs.asked()).toEqual([]);
    },
  );

  it("are asked for the version only by a run that is kept, whose key names it", async () => {
    install("one", 1_000);

    await transpiled(transpiler(undefined, true));
    expect(stubs.asked()).toEqual([SEARCH_LIST]);

    await transpiled(transpiler());
    expect(stubs.asked().slice(1)).toEqual([SEARCH_LIST, VERSION]);
  });

  it("are asked once for every Transpiler handed the same probes", async () => {
    install("one", 1_000);
    const probes = new ToolchainProbes(fs);

    await transpiled(transpiler(probes));
    await transpiled(transpiler(probes));

    expect(stubs.asked()).toEqual([SEARCH_LIST, VERSION]);
  });

  it("are asked by each Transpiler handed none", async () => {
    install("one", 1_000);

    await transpiled(transpiler());
    await transpiled(transpiler());

    expect(stubs.asked()).toHaveLength(4);
  });

  it("are asked again by one long-lived Transpiler only when the compiler is replaced", async () => {
    install("one", 1_000);
    const served = transpiler();

    await transpiled(served);
    await transpiled(served);
    expect(stubs.asked()).toHaveLength(2);

    install("two", 2_000);
    await transpiled(served);
    expect(stubs.asked()).toHaveLength(4);
  });

  describe("the third question, asked before this header is read", () => {
    beforeEach(() => {
      writeFileSync(
        join(dir, "sensor.h"),
        '#include "nowhere.h"\nint sensor_read(void);\n',
      );
    });

    it("is asked once by one long-lived Transpiler too", async () => {
      install("one", 1_000);
      // Nothing is kept, so both runs read the header
      const served = transpiler(undefined, true);

      await transpiled(served);
      await transpiled(served);

      expect(stubs.asked()).toEqual([SEARCH_LIST, OPENED_PATHS]);
    });

    it.each<[string, string | undefined, number]>([
      ["is not asked again for a header the run before kept", undefined, 1],
      [
        "is asked again after a run it failed, which is not kept",
        OPENED_PATHS,
        2,
      ],
    ])("%s", async (_, refused, times) => {
      install("one", 1_000, refused);
      await transpiled(transpiler());
      install("one", 1_000);
      await transpiled(transpiler());

      expect(
        stubs.asked().filter((question) => question === OPENED_PATHS),
      ).toHaveLength(times);
    });
  });

  it("ask a compiler that does not answer once a run, not once a header", async () => {
    writeFileSync(join(dir, "motor.h"), "int motor_run(void);\n");
    install("one", 1_000, SEARCH_LIST);
    const served = transpiler(undefined, true);
    const reads = `#include "motor.h"\n${READS_A_HEADER}`;

    await transpiled(served, reads);
    expect(stubs.asked()).toEqual([SEARCH_LIST]);

    await transpiled(served, reads);
    expect(stubs.asked()).toEqual([SEARCH_LIST, SEARCH_LIST]);
  });

  it("ask each compiler E0516 names for its version, and only for E0516", async () => {
    withoutCompilers();
    const packages = join(dir, "PLATFORMIO_CORE_DIR", "packages");
    for (const version of ["one", "two"]) {
      const folder = join(packages, version, "bin");
      mkdirSync(folder, { recursive: true });
      stubs.answering(join(folder, "gcc"), version);
    }
    const served = transpiler();

    await transpiled(served, READS_NONE);
    expect(stubs.asked()).toEqual([]);

    const result = await transpile(served);
    expect(result.errors.map((error) => error.message)).toEqual([
      expect.stringContaining("E0516"),
    ]);
    expect(result.errors[0]?.helpText).toMatch(/gcc' \(one\).*gcc' \(two\)/);
    expect(stubs.asked()).toEqual([VERSION, VERSION]);
  });

  it("find a compiler installed after a long-lived Transpiler first looked", async () => {
    withoutCompilers();
    const served = transpiler();
    const before = await transpile(served);
    expect(before.success).toBe(false);
    expect(before.errors[0]?.message).toContain("E0516");

    install("one", 1_000);

    await transpiled(served);
  });
});
