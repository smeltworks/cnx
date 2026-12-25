/**
 * Unit tests for MisraKey and CppcheckInstall: the parts of the key that all
 * files share, and that each part changes it.
 */
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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

  it("reads a module with what it imports, and without comments", () => {
    const module = write(
      "judge.ts",
      'import LIMIT from "./limit";\nexport default (n: number) => n > LIMIT;\n',
    );
    write("limit.ts", "export default 1;\n");
    const before = MisraKey.codeOf(module);
    write("limit.ts", "// one\nexport default 1;\n");
    expect(MisraKey.codeOf(module)).toBe(before);
    write("limit.ts", "export default 2;\n");
    expect(MisraKey.codeOf(module)).not.toBe(before);
  });

  it("covers the baseline and the dump check", () => {
    const code = MisraKey.codeOf(
      join(__dirname, "../validate-c/MisraAnalysis.ts"),
    );
    expect(code).toContain("misra-c2012-14.1");
    expect(code).toContain("is initialized with {0}");
  });

  describe("the installed cppcheck", () => {
    function program(name: string, version: string): void {
      const path = write(`bin/${name}`, `#!/bin/sh\necho '${version}'\n`);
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
      ["its version", () => program("cppcheck", "Cppcheck 2")],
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

    it("has none without a cppcheck that runs", () => {
      write("bin/cppcheck", "#!/bin/sh\nexit 1\n");
      expect(fingerprint()).toBeNull();
      vi.stubEnv("PATH", join(dir, "nowhere"));
      expect(fingerprint()).toBeNull();
      expect(MisraKey.shared()).toBeNull();
    });
  });
});
