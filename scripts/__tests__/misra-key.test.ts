/**
 * Unit tests for MisraKey and CppcheckInstall: the parts of the key that all
 * files share, and that each part changes it.
 */
import {
  chmodSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import SourceModule from "../utils/SourceModule";
import CppcheckInstall from "../validate-c/CppcheckInstall";
import MisraKey from "../validate-c/MisraKey";

describe("MisraKey", () => {
  let dir: string;

  function write(name: string, text: string): string {
    const path = join(dir, name);
    writeFileSync(path, text, "utf-8");
    return path;
  }

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "cnx-misra-key-"));
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    rmSync(dir, { recursive: true, force: true });
  });

  it("changes with each of its parts", () => {
    const closure = { files: new Set<string>(), digest: "digest" };
    const keys = [
      MisraKey.of("shared", ["-DA=1", "a.c"], closure),
      MisraKey.of("other", ["-DA=1", "a.c"], closure),
      MisraKey.of("shared", ["-DA=2", "a.c"], closure),
      MisraKey.of("shared", ["-DA=1 a.c"], closure),
      MisraKey.of("shared", ["-DA=1", "a.c"], { ...closure, digest: "x" }),
    ];
    expect(new Set(keys).size).toBe(keys.length);
  });

  describe("the code a result comes from", () => {
    beforeEach(() => {
      for (const part of ["scripts", "src/cnx/utils"]) {
        cpSync(join(SourceModule.rootDir, part), join(dir, part), {
          recursive: true,
          filter: (path) => !path.endsWith("__tests__"),
        });
      }
    });

    function change(module: string, text: string): void {
      const path = join(dir, module);
      writeFileSync(path, `${readFileSync(path, "utf-8")}\n${text}\n`, "utf-8");
    }

    it.each([
      // Starts cppcheck, and reads how it ended
      "scripts/utils/ProcessPool.ts",
      "src/cnx/utils/ExecFailure.ts",
      "scripts/validate-c/ToolRun.ts",
      // Judges what it found
      "scripts/validate-c/MisraAnalysis.ts",
      "scripts/misra-baseline.ts",
      "scripts/misra-dump.ts",
      // Decides whether the result is remembered, and under which key
      "scripts/validate-c/MisraRun.ts",
      "scripts/validate-c/IncludeClosure.ts",
      "scripts/validate-c/CleanResults.ts",
      "scripts/validate-c/CppcheckInstall.ts",
    ])("has %s in it", (module) => {
      const before = MisraKey.codeOf(dir);
      change(module, "console.log();");
      expect(MisraKey.codeOf(dir)).not.toBe(before);
    });

    it("has no comment in it, and no module that takes no part", () => {
      const before = MisraKey.codeOf(dir);
      change("scripts/validate-c/MisraRun.ts", "// a comment");
      change("scripts/utils/JobLimit.ts", "console.log();");
      expect(MisraKey.codeOf(dir)).toBe(before);
    });
  });

  describe("the installed cppcheck", () => {
    /** It takes its version from elsewhere, as a wrapper around one does. */
    function program(name: string, version: string, more = ""): void {
      const from = write(`version-of-${name}`, `${version}\n`);
      const path = write(`bin/${name}`, `#!/bin/sh\ncat '${from}'\n${more}`);
      chmodSync(path, 0o755);
    }

    function fingerprint(): string | null {
      return CppcheckInstall.fingerprint(dir);
    }

    beforeEach(() => {
      mkdirSync(join(dir, "bin"));
      mkdirSync(join(dir, "share/cppcheck/addons"), { recursive: true });
      mkdirSync(join(dir, "share/cppcheck/cfg"));
      program("cppcheck", "Cppcheck 1");
      program("python3", "Python 1");
      write("share/cppcheck/addons/misra.py", "# misra\n");
      write("share/cppcheck/cfg/std.cfg", "<def/>\n");
      vi.stubEnv("PATH", `${join(dir, "bin")}:${process.env.PATH}`);
    });

    it("looks beside the cppcheck on PATH first", () => {
      expect(CppcheckInstall.addonDirs()[0]).toBe(
        join(dir, "share/cppcheck/addons"),
      );
    });

    it("has a fingerprint that stays the same", () => {
      expect(fingerprint()).not.toBeNull();
      expect(fingerprint()).toBe(fingerprint());
    });

    it.each([
      ["the program", () => program("cppcheck", "Cppcheck 1", "# new\n")],
      ["its version", () => program("cppcheck", "Cppcheck 2")],
      ["the Python", () => program("python3", "Python 1", "# new\n")],
      ["the Python version", () => program("python3", "Python 2")],
      [
        "an addon file",
        () => write("share/cppcheck/addons/misra.py", "# new\n"),
      ],
      [
        "a new addon file",
        () => write("share/cppcheck/addons/misra_9.py", "\n"),
      ],
      [
        "its library configuration",
        () => write("share/cppcheck/cfg/std.cfg", "<def>\n"),
      ],
      ["an addon in the working directory", () => write("misra.py", "\n")],
    ])("has another fingerprint after a change to %s", (_what, change) => {
      const before = fingerprint();
      change();
      expect(fingerprint()).not.toBeNull();
      expect(fingerprint()).not.toBe(before);
    });

    it("is in the key all files share, and so is the code", () => {
      const codeOf = vi.spyOn(MisraKey, "codeOf").mockReturnValue("code");
      const first = MisraKey.shared();
      program("cppcheck", "Cppcheck 2");
      const otherInstall = MisraKey.shared();
      codeOf.mockReturnValue("other code");
      const otherCode = MisraKey.shared();
      expect(codeOf).toHaveBeenCalledWith(SourceModule.rootDir);
      expect(first).not.toBeNull();
      expect(new Set([first, otherInstall, otherCode]).size).toBe(3);
    });

    it("has none without a cppcheck that runs", () => {
      write("bin/cppcheck", "#!/bin/sh\nexit 1\n");
      expect(fingerprint()).toBeNull();
      vi.stubEnv("PATH", join(dir, "nowhere"));
      expect(fingerprint()).toBeNull();
      expect(MisraKey.shared()).toBeNull();
    });
  });
});
