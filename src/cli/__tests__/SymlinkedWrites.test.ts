/**
 * Issue #2861: a repository can check in a symbolic link at a path cnx writes
 * or cleans up, and a normal command then changed whatever the link named,
 * outside the project.
 *
 * Uses the real filesystem because the defect IS what happens on disk: a mock
 * has no links to follow. Every case plants one link in `project/` that leads
 * to `outside/`, runs a command, and compares `outside/` with what it held
 * before. The controls beside them are the same commands with no link, with a
 * link that stays inside the project, or with a link at a directory the
 * person running cnx named on the command line, and must go on working.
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
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";

import CleanCommand from "../CleanCommand";
import ConfigLoader from "../ConfigLoader";
import EffectiveConfig from "../EffectiveConfig";
import PlatformIOCommand from "../PlatformIOCommand";
import Runner from "../Runner";
import Transpiler from "../Transpiler";
import type IParsedArgs from "../types/IParsedArgs";
import NodeFileSystem from "../../cnx/PARSE/1-Discover/NodeFileSystem";
import type ITranspilerConfig from "../../cnx/types/ITranspilerConfig";
import Write from "../../cnx/WRITE/1-Write/Write";

const SIXTY_DAYS_AGO = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);
const PIO_INI = "[env:native]\nplatform = native\n";
const ANSWER = "u32 answer() {\n    return 42;\n}\n";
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
    writeFileSync(join(project, "main.cnx"), ANSWER);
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

  /**
   * What `command` printed as its error before it exited, or "" when it
   * finished. An error it let escape is not caught here.
   */
  function errorOf(command: () => void): string {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const exit = vi.spyOn(process, "exit").mockImplementation(() => {
      throw new Error("exit");
    });
    try {
      command();
      return "";
    } catch (error) {
      if (exit.mock.calls.length === 0) throw error;
      return errors.mock.calls.join("\n");
    }
  }

  /** What `--pio-install` printed as its error, or "" when it installed */
  function install(): string {
    return errorOf(() => PlatformIOCommand.install(NodeFileSystem.instance));
  }

  /**
   * A run of `cnx` with these arguments over the project's config file, as
   * the command line starts one: its exit code and what it printed
   */
  async function cnx(
    args: Partial<IParsedArgs>,
  ): Promise<{ exitCode: number; printed: string }> {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const input = args.inputFiles?.[0] ?? join(project, "main.cnx");
    const exitCode = await Runner.execute(
      EffectiveConfig.of(
        { inputFiles: [input], target: "host", noCache: true, ...args },
        ConfigLoader.load(dirname(input)),
      ),
    );
    return { exitCode, printed: errors.mock.calls.join("\n") };
  }

  /** The project's config file names these */
  function configure(config: Record<string, string>): void {
    writeFileSync(join(project, "cnx.config.json"), JSON.stringify(config));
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
      name: "an output file of a C++ run",
      plant: () =>
        symlinkSync(join(outside, "victim.txt"), join(project, "main.cpp")),
      config: () => ({ noCache: true, cppRequired: true }),
      link: "main.cpp",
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
      name: "the directory sources go to, with headers elsewhere",
      plant: () => {
        symlinkSync(outside, join(project, "build"), "dir");
        mkdirSync(join(project, "include"));
      },
      config: () => ({
        noCache: true,
        outDir: join(project, "build"),
        headerOutDir: join(project, "include"),
      }),
      link: "build",
    },
    {
      name: "a directory below the one the user named",
      plant: () => {
        mkdirSync(join(project, "part"));
        writeFileSync(join(project, "part", "part.cnx"), ANSWER);
        writeFileSync(
          join(project, "main.cnx"),
          '#include "part/part.cnx"\n\nu32 run() {\n    return 1;\n}\n',
        );
        mkdirSync(join(project, "build"));
        symlinkSync(outside, join(project, "build", "part"), "dir");
      },
      config: () => ({
        noCache: true,
        outDir: join(project, "build"),
        outDirNamedByUser: true,
      }),
      link: join("build", "part"),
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
      expect(failure).toContain("error[E0984]");
      expect(failure).toContain(link);
    },
  );

  // A run on text, as an editor starts one, writes no output but keeps a cache
  it("a run on source text refuses a link at the .cnx directory", async () => {
    symlinkSync(outside, join(project, ".cnx"), "dir");
    const before = outsideNow();

    const result = await new Transpiler(
      { input: join(project, "main.cnx"), outDir: project, target: "host" },
      NodeFileSystem.instance,
    ).transpile({
      kind: "source",
      source: ANSWER,
      sourcePath: join(project, "main.cnx"),
    });

    expect(outsideNow()).toEqual(before);
    expect(result.errors.map((error) => error.message).join("\n")).toContain(
      "error[E0984]",
    );
  });

  // The sweep deletes only where the run has just written, so the write is
  // what stops it above. This is the deletion alone, as the cache makes it.
  it("the cache deletes no entry through a linked cache directory", () => {
    mkdirSync(join(project, ".cnx", "cache"), { recursive: true });
    symlinkSync(outside, join(project, ".cnx", "cache", "preprocess"), "dir");
    const before = outsideNow();
    const cache = Write.cacheWriter(NodeFileSystem.instance, project);

    expect(() =>
      cache.remove(join(project, ".cnx", "cache", "preprocess", "victim.txt")),
    ).toThrow("error[E0984]");

    expect(outsideNow()).toEqual(before);
  });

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
    "--pio-install refuses a link at $name, and installs nothing",
    ({ plant, link }) => {
      plant();
      const before = outsideNow();
      const projectBefore = readdirSync(project);

      const failure = install();

      expect(outsideNow()).toEqual(before);
      expect(failure).toContain("error[E0984]");
      expect(failure).toContain(link);
      expect(readdirSync(project)).toEqual(projectBefore);
      expect(readFileSync(join(project, "cnx.config.json"), "utf-8")).toBe(
        "{}\n",
      );
    },
  );

  // #1233: a .c is written only when its header is
  it("a transpile that refuses one output writes none, and says so", async () => {
    symlinkSync(outside, join(project, "include"), "dir");

    const result = await new Transpiler(
      {
        input: join(project, "main.cnx"),
        outDir: project,
        headerOutDir: join(project, "include"),
        target: "host",
        noCache: true,
      },
      NodeFileSystem.instance,
    ).transpile({ kind: "files" });

    expect(existsSync(join(project, "main.c"))).toBe(false);
    expect(result.success).toBe(false);
    expect(result.outputFiles).toEqual([]);
  });

  describe("--clean", () => {
    /** `cnx --clean` on `input`, over the project's config file */
    function clean(
      input: string,
      args: Partial<IParsedArgs> = {},
    ): { exitCode: number; printed: string } {
      const errors = vi.spyOn(console, "error").mockImplementation(() => {});
      const exitCode = CleanCommand.execute(
        EffectiveConfig.of(
          { inputFiles: [input], target: "host", noCache: true, ...args },
          ConfigLoader.load(dirname(input)),
        ),
      );
      return { exitCode, printed: errors.mock.calls.join("\n") };
    }

    beforeEach(() => {
      symlinkSync(outside, join(project, "include"), "dir");
      // What is there says cnx generated it, so the link is what stops it
      writeFileSync(
        join(outside, "main.h"),
        "/**\n * generated by cnx from: main.cnx\n */\n",
      );
    });

    it("deletes nothing through a linked header directory, and fails", () => {
      configure({ headerOut: "include" });
      const before = outsideNow();

      const { exitCode, printed } = clean(join(project, "main.cnx"));

      expect(outsideNow()).toEqual(before);
      expect(printed).toContain("error[E0984]");
      expect(exitCode).toBe(1);
    });

    it("examines the project, not only the entry's directory", () => {
      configure({ headerOut: "include" });
      mkdirSync(join(project, "src"));
      writeFileSync(join(project, "src", "main.cnx"), ANSWER);
      const before = outsideNow();

      const { exitCode, printed } = clean(join(project, "src", "main.cnx"));

      expect(outsideNow()).toEqual(before);
      expect(printed).toContain("error[E0984]");
      expect(exitCode).toBe(1);
    });

    // Control: the header directory is the user's own link
    it("follows a link at a header directory the user named", () => {
      const { exitCode } = clean(join(project, "main.cnx"), {
        headerOutDir: join(project, "include"),
      });

      expect(existsSync(join(outside, "main.h"))).toBe(false);
      expect(exitCode).toBe(0);
    });
  });

  describe("who named the directory, as the command line knows it", () => {
    it("refuses a linked header directory the config file names", async () => {
      configure({ headerOut: "include" });
      symlinkSync(outside, join(project, "include"), "dir");
      const before = outsideNow();

      const { exitCode, printed } = await cnx({});

      expect(outsideNow()).toEqual(before);
      expect(printed).toContain("error[E0984]");
      expect(exitCode).toBe(1);
      expect(existsSync(join(project, "main.c"))).toBe(false);
    });

    it("refuses a linked output directory the config file names", async () => {
      configure({ output: "build/" });
      symlinkSync(outside, join(project, "build"), "dir");
      const before = outsideNow();

      const { exitCode, printed } = await cnx({});

      expect(outsideNow()).toEqual(before);
      expect(printed).toContain("error[E0984]");
      expect(exitCode).toBe(1);
    });

    // #2901: the entry's file, under the name the config gives it. What is
    // there says cnx generated it, so the link is what stops the run
    it("refuses the config file's output file", async () => {
      configure({ output: "build/out.c" });
      symlinkSync(outside, join(project, "build"), "dir");
      writeFileSync(
        join(outside, "out.c"),
        "/**\n * generated by cnx from: main.cnx\n */\n",
      );
      const before = outsideNow();

      const { exitCode, printed } = await cnx({});

      expect(outsideNow()).toEqual(before);
      expect(printed).toContain("error[E0984]");
      expect(exitCode).toBe(1);
    });

    // Controls: the same links, at a directory typed on the command line
    it("follows a linked header directory the user named", async () => {
      symlinkSync(outside, join(project, "include"), "dir");

      const { exitCode } = await cnx({
        headerOutDir: join(project, "include"),
      });

      expect(exitCode).toBe(0);
      expect(readFileSync(join(outside, "main.h"), "utf-8")).toContain(
        "answer",
      );
    });

    it("follows a linked output directory the user named", async () => {
      symlinkSync(outside, join(project, "build"), "dir");

      const { exitCode } = await cnx({
        outputPath: join(project, "build") + "/",
      });

      expect(exitCode).toBe(0);
      expect(readFileSync(join(outside, "main.c"), "utf-8")).toContain(
        "answer",
      );
    });

    it("follows the linked directory of an output file the user named", async () => {
      symlinkSync(outside, join(project, "build"), "dir");

      const { exitCode } = await cnx({
        outputPath: join(project, "build", "out.c"),
      });

      expect(exitCode).toBe(0);
      expect(readFileSync(join(outside, "out.c"), "utf-8")).toContain("answer");
    });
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

      CleanCommand.execute(
        EffectiveConfig.of(
          { inputFiles: [join(project, "main.cnx")], noCache: true },
          ConfigLoader.load(project),
        ),
      );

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

    // The uninstall makes two changes, and a refusal at the second left the
    // first made: the script gone and `platformio.ini` still naming it
    it("--pio-uninstall refuses a linked platformio.ini, and removes nothing", () => {
      writeFileSync(join(project, "cnx_build.py"), "# the build script\n");
      writeFileSync(
        join(outside, "platformio.ini"),
        `${PIO_INI}extra_scripts = pre:cnx_build.py\n`,
      );
      symlinkSync(
        join(outside, "platformio.ini"),
        join(project, "platformio.ini"),
      );
      const before = outsideNow();

      const failure = errorOf(() =>
        PlatformIOCommand.uninstall(NodeFileSystem.instance),
      );

      expect(failure).toContain("error[E0984]");
      expect(failure).toContain(join(project, "platformio.ini"));
      expect(existsSync(join(project, "cnx_build.py"))).toBe(true);
      expect(outsideNow()).toEqual(before);
    });

    it("control: --pio-uninstall removes the script and its entry with no link", () => {
      writeFileSync(join(project, "cnx_build.py"), "# the build script\n");
      writeFileSync(
        join(project, "platformio.ini"),
        `${PIO_INI}extra_scripts = pre:cnx_build.py\n`,
      );

      expect(
        errorOf(() => PlatformIOCommand.uninstall(NodeFileSystem.instance)),
      ).toBe("");

      expect(existsSync(join(project, "cnx_build.py"))).toBe(false);
      expect(
        readFileSync(join(project, "platformio.ini"), "utf-8"),
      ).not.toContain("cnx_build.py");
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
