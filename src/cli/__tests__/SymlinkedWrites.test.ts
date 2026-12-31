/**
 * Issue #2861: a repository can check in a symbolic link at a path cnx writes
 * or cleans up, and a normal command then changed whatever the link named,
 * outside the project.
 *
 * Uses the real filesystem because the defect IS what happens on disk: a mock
 * has no links to follow. Every case plants one link in `project/` that leads
 * to `outside/`, runs a command, and compares `outside/` with what it held
 * before. The controls beside them are the same commands with no link, or
 * with a link that stays inside the project, and must go on working.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

import CleanCommand from "../CleanCommand";
import PlatformIOCommand from "../PlatformIOCommand";
import Transpiler from "../Transpiler";
import NodeFileSystem from "../../cnx/PARSE/1-Discover/NodeFileSystem";
import type ITranspilerConfig from "../../cnx/types/ITranspilerConfig";

const SIXTY_DAYS_AGO = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);
const PIO_INI = "[env:native]\nplatform = native\n";
const WITH_C_HEADER =
  '#include "dev.h"\n\ni32 readDevice() {\n    i32 value <- global.dev_read();\n    return value;\n}\n';

describe("cnx changes nothing through a symbolic link that leaves the project (#2861)", () => {
  let base: string;
  let project: string;
  let outside: string;

  beforeEach(() => {
    base = mkdtempSync(join(tmpdir(), "cnx-2861-"));
    project = join(base, "project");
    outside = join(base, "outside");
    mkdirSync(project);
    mkdirSync(outside);
    writeFileSync(join(outside, "victim.txt"), "victim original\n");
    writeFileSync(join(outside, "victim.ini"), PIO_INI);
    // Older than the cache keeps an entry, so a sweep of this directory
    // would delete it
    utimesSync(join(outside, "victim.txt"), SIXTY_DAYS_AGO, SIXTY_DAYS_AGO);
    writeFileSync(join(project, "cnx.config.json"), "{}\n");
    writeFileSync(join(project, "dev.h"), "int dev_read(void);\n");
    writeFileSync(
      join(project, "main.cnx"),
      "u32 answer() {\n    return 42;\n}\n",
    );
    vi.spyOn(process, "cwd").mockReturnValue(project);
    vi.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    rmSync(base, { recursive: true, force: true });
  });

  /** Every entry of `outside/` and what it holds */
  function outsideNow(): string[] {
    return readdirSync(outside)
      .sort((a, b) => (a < b ? -1 : 1))
      .map((name) => {
        const path = join(outside, name);
        return lstatSync(path).isDirectory()
          ? `${name}/`
          : `${name}: ${readFileSync(path, "utf-8")}`;
      });
  }

  /** What a run of the transpiler on `main.cnx` said went wrong, or "" */
  async function transpile(
    config: Partial<ITranspilerConfig> = {},
  ): Promise<string> {
    try {
      const result = await new Transpiler(
        {
          input: join(project, "main.cnx"),
          outDir: project,
          target: "host",
          ...config,
        },
        NodeFileSystem.instance,
      ).transpile({ kind: "files" });
      return result.errors.map((error) => error.message).join("\n");
    } catch (error) {
      return String(error);
    }
  }

  /** What `--pio-install` said went wrong, or "" */
  function install(): string {
    try {
      PlatformIOCommand.install(NodeFileSystem.instance);
      return "";
    } catch (error) {
      return String(error);
    }
  }

  const REFUSED_TRANSPILES: {
    name: string;
    plant: () => void;
    config?: () => Partial<ITranspilerConfig>;
    link: string;
  }[] = [
    {
      name: "an output file",
      plant: () =>
        symlinkSync(join(outside, "victim.txt"), join(project, "main.c")),
      config: () => ({ noCache: true }),
      link: "main.c",
    },
    {
      name: "the directory headers go to",
      plant: () => symlinkSync(outside, join(project, "include"), "dir"),
      config: () => ({
        noCache: true,
        headerOutDir: join(project, "include"),
      }),
      link: "include",
    },
    {
      name: "the cache's config file",
      plant: () => {
        mkdirSync(join(project, ".cnx"));
        symlinkSync(
          join(outside, "victim.txt"),
          join(project, ".cnx", "config.json"),
        );
      },
      link: "config.json",
    },
    {
      name: "the .cnx directory",
      plant: () => symlinkSync(outside, join(project, ".cnx"), "dir"),
      link: ".cnx",
    },
    {
      name: "a cache directory that is swept",
      plant: () => {
        mkdirSync(join(project, ".cnx", "cache"), { recursive: true });
        symlinkSync(
          outside,
          join(project, ".cnx", "cache", "preprocess"),
          "dir",
        );
        writeFileSync(join(project, "main.cnx"), WITH_C_HEADER);
      },
      link: "preprocess",
    },
  ];

  it.each(REFUSED_TRANSPILES)(
    "a transpile refuses a link at $name",
    async ({ plant, config, link }) => {
      plant();
      const before = outsideNow();

      const failure = await transpile(config?.());

      expect(outsideNow()).toEqual(before);
      expect(failure).toContain("symbolic link");
      expect(failure).toContain(link);
    },
  );

  const REFUSED_INSTALLS: { name: string; plant: () => void; link: string }[] =
    [
      {
        name: "cnx_build.py",
        plant: () => {
          writeFileSync(join(project, "platformio.ini"), PIO_INI);
          symlinkSync(
            join(outside, "victim.txt"),
            join(project, "cnx_build.py"),
          );
        },
        link: "cnx_build.py",
      },
      {
        name: "platformio.ini",
        plant: () =>
          symlinkSync(
            join(outside, "victim.ini"),
            join(project, "platformio.ini"),
          ),
        link: "platformio.ini",
      },
    ];

  it.each(REFUSED_INSTALLS)(
    "--pio-install refuses a link at $name",
    ({ plant, link }) => {
      plant();
      const before = outsideNow();

      const failure = install();

      expect(outsideNow()).toEqual(before);
      expect(failure).toContain("symbolic link");
      expect(failure).toContain(link);
    },
  );

  // #1233: a .c is written only when its header is
  it("a transpile that refuses one output writes none", async () => {
    symlinkSync(outside, join(project, "include"), "dir");

    await transpile({ noCache: true, headerOutDir: join(project, "include") });

    expect(existsSync(join(project, "main.c"))).toBe(false);
  });

  it("--clean deletes nothing through a linked header directory", () => {
    symlinkSync(outside, join(project, "include"), "dir");
    writeFileSync(join(outside, "main.h"), "not cnx's to delete\n");
    const before = outsideNow();
    const failures = vi.spyOn(console, "error").mockImplementation(() => {});

    CleanCommand.execute(
      join(project, "main.cnx"),
      project,
      join(project, "include"),
    );

    expect(outsideNow()).toEqual(before);
    expect(failures.mock.calls.join("\n")).toContain("symbolic link");
  });

  it("--clean examines the project, not only the entry's directory", () => {
    mkdirSync(join(project, "src"));
    writeFileSync(
      join(project, "src", "main.cnx"),
      "u32 answer() {\n    return 42;\n}\n",
    );
    symlinkSync(outside, join(project, "include"), "dir");
    writeFileSync(join(outside, "main.h"), "not cnx's to delete\n");
    const before = outsideNow();
    vi.spyOn(console, "error").mockImplementation(() => {});

    CleanCommand.execute(
      join(project, "src", "main.cnx"),
      join(project, "src"),
      join(project, "include"),
    );

    expect(outsideNow()).toEqual(before);
  });

  describe("controls: what must go on working", () => {
    it("a project with no link is transpiled, and its cache written", async () => {
      writeFileSync(join(project, "main.cnx"), WITH_C_HEADER);
      const before = outsideNow();

      expect(await transpile()).toBe("");

      expect(readFileSync(join(project, "main.c"), "utf-8")).toContain(
        "readDevice",
      );
      expect(existsSync(join(project, ".cnx", "config.json"))).toBe(true);
      expect(
        readdirSync(join(project, ".cnx", "cache", "preprocess")).length,
      ).toBeGreaterThan(0);
      expect(outsideNow()).toEqual(before);
    });

    it("a link that stays inside the project is followed", async () => {
      mkdirSync(join(project, "headers"));
      symlinkSync(join(project, "headers"), join(project, "include"), "dir");

      expect(
        await transpile({
          noCache: true,
          headerOutDir: join(project, "include"),
        }),
      ).toBe("");

      expect(readdirSync(join(project, "headers"))).toEqual(["main.h"]);
    });

    it("a project reached through a link is transpiled", async () => {
      const alias = join(base, "alias");
      symlinkSync(project, alias, "dir");

      const result = await new Transpiler(
        {
          input: join(alias, "main.cnx"),
          outDir: alias,
          target: "host",
        },
        NodeFileSystem.instance,
      ).transpile({ kind: "files" });

      expect(result.errors).toEqual([]);
      expect(readFileSync(join(project, "main.c"), "utf-8")).toContain(
        "answer",
      );
      expect(existsSync(join(project, ".cnx", "config.json"))).toBe(true);
    });

    // PlatformIO's `symlink://` lib_deps: the library is reached through a
    // link, and its output goes beside its source. Which trees a run writes
    // into is #2151's question, and this fix does not answer it.
    it("an included library reached through a link is written beside its source", async () => {
      const library = join(base, "library", "src");
      mkdirSync(library, { recursive: true });
      writeFileSync(
        join(library, "Lib.cnx"),
        "scope Lib {\n    public u32 answer() {\n        return 42;\n    }\n}\n",
      );
      const libdeps = join(project, ".pio", "libdeps", "native");
      mkdirSync(libdeps, { recursive: true });
      symlinkSync(join(base, "library"), join(libdeps, "Lib"), "dir");
      writeFileSync(
        join(project, "main.cnx"),
        "#include <Lib.cnx>\n\nu32 run() {\n    u32 value <- Lib.answer();\n    return value;\n}\n",
      );

      expect(
        await transpile({
          noCache: true,
          includeDirs: [join(libdeps, "Lib", "src")],
        }),
      ).toBe("");

      expect(existsSync(join(library, "Lib.c"))).toBe(true);
      expect(existsSync(join(library, "Lib.h"))).toBe(true);
    });

    it("--clean deletes a project's own generated files", async () => {
      expect(await transpile({ noCache: true })).toBe("");
      expect(existsSync(join(project, "main.c"))).toBe(true);

      CleanCommand.execute(join(project, "main.cnx"), project);

      expect(existsSync(join(project, "main.c"))).toBe(false);
      expect(existsSync(join(project, "main.h"))).toBe(false);
    });

    it("--pio-install writes a project with no link", () => {
      writeFileSync(join(project, "platformio.ini"), PIO_INI);

      expect(install()).toBe("");

      expect(readFileSync(join(project, "cnx_build.py"), "utf-8")).toContain(
        "transpile_cnx",
      );
      expect(readFileSync(join(project, "platformio.ini"), "utf-8")).toContain(
        "cnx_build.py",
      );
    });

    it("--pio-uninstall removes a linked cnx_build.py, and not what it names", () => {
      writeFileSync(join(project, "platformio.ini"), PIO_INI);
      symlinkSync(join(outside, "victim.txt"), join(project, "cnx_build.py"));
      const before = outsideNow();

      PlatformIOCommand.uninstall(NodeFileSystem.instance);

      expect(existsSync(join(project, "cnx_build.py"))).toBe(false);
      expect(outsideNow()).toEqual(before);
    });
  });
});
