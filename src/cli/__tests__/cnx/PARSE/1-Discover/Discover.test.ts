import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";

import Discover from "../../../../../cnx/PARSE/1-Discover/Discover";
import IncludeResolver from "../../../../../cnx/PARSE/1-Discover/IncludeResolver";
import Preprocessor from "../../../../../cnx/PARSE/2-Parse/preprocessor/Preprocessor";
import RunAnchor from "../../../../../cnx/PARSE/1-Discover/RunAnchor";
import EFileType from "../../../../../cnx/PARSE/1-Discover/types/EFileType";
import MockFileSystem from "../../../MockFileSystem";
import GeneratedBanner from "../../../../../cnx/utils/GeneratedBanner";
import type ISourceGraph from "../../../../../cnx/PARSE/1-Discover/types/ISourceGraph";
import type TTranspileInput from "../../../../../cnx/types/TTranspileInput";
import type IRunAnchor from "../../../../../cnx/PARSE/1-Discover/types/IRunAnchor";
import type IWorkspaceMemory from "../../../../../cnx/PARSE/1-Discover/types/IWorkspaceMemory";

/** A run that is one of a kind: nothing an earlier search read */
function noWorkspace(): IWorkspaceMemory {
  return { folders: new Map(), files: new Map() };
}

/**
 * #1444 box 1: 1.1 Discover emits a `SourceGraph` carrying the file set, each
 * file's kind, the include edges, topological order and resolved absolute
 * paths, frozen at the end of 1.1.
 */
describe("Discover", () => {
  let fs: MockFileSystem;

  // #1844: a run with headers needs a preprocessor. This one hands back the
  // header as written, which is what a C compile meets in these headers.
  // #2166: a developer's export must not decide what a run's anchor names
  // ADR-010: a compile database's compiler runs only from a PATH directory
  // or a toolchain folder, so each test's machine has `/usr/bin` on PATH
  const exported = {
    CNX_CROSS_COMPILER: process.env.CNX_CROSS_COMPILER,
    PATH: process.env.PATH,
  };

  beforeEach(() => {
    delete process.env.CNX_CROSS_COMPILER;
    process.env.PATH = "/usr/bin";
    vi.spyOn(Preprocessor.prototype, "isAvailable").mockReturnValue(true);
    vi.spyOn(Preprocessor.prototype, "preprocess").mockImplementation(
      async (file: string) => ({
        content: fs.readFile(file),
        success: true,
        originalFile: file,
      }),
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    for (const [name, value] of Object.entries(exported)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });

  const noIncludeDirs: string[] = [];
  const settings = {
    input: "/proj/src/app.cnx",
    includeDirs: noIncludeDirs,
    defines: { BOARD: "uno" },
    outDir: "",
    debugMode: false,
  };

  /** `app.cnx` includes `lib.cnx` and a C header; the header includes nothing. */
  function project(): MockFileSystem {
    return new MockFileSystem()
      .addFile(
        "/proj/src/app.cnx",
        '#include "lib.cnx"\n#include "board.h"\n\nvoid main() { }\n',
      )
      .addFile("/proj/src/lib.cnx", "u32 twice(u32 v) { return v * 2; }\n")
      .addFile("/proj/src/board.h", "#define LED 13\n");
  }

  async function discover(files: MockFileSystem): Promise<{
    graph: ISourceGraph;
    warnings: string[];
  }> {
    fs = files;
    const warnings: string[] = [];
    const anchor = RunAnchor.at(settings.input, null, settings, fs);
    const { graph } = Discover.run(
      { kind: "files" },
      anchor,
      settings,
      fs,
      warnings,
      noWorkspace(),
    );
    return { graph, warnings };
  }

  // #1991: 1.1 reads the target catalog, so no later stage reads the disk for it
  it("carries the target catalog's text and path", async () => {
    const { graph } = await discover(project());

    expect(graph.targetCatalog.path).toMatch(/targets[\\/]targets\.cnx$/);
    expect(graph.targetCatalog.text).toBe(
      fs.readFile(graph.targetCatalog.path),
    );
    expect(graph.targetCatalog.text.length).toBeGreaterThan(0);
  });

  // #1991: 1.1 names every output path, so no later stage asks PathResolver
  it("names each file's output paths, below its input directory", async () => {
    fs = new MockFileSystem()
      .addFile("/proj/app.cnx", '#include "src/lib.cnx"\n\nvoid main() { }\n')
      .addFile("/proj/src/lib.cnx", "u32 twice(u32 v) { return v * 2; }\n");
    const tree = { ...settings, input: "/proj/app.cnx", outDir: "/out" };
    const anchor = RunAnchor.at(tree.input, null, tree, fs);
    const { graph } = Discover.run(
      { kind: "files" },
      anchor,
      tree,
      fs,
      [],
      noWorkspace(),
    );

    expect(graph.outputs.c.get("/proj/src/lib.cnx")).toEqual({
      selfInclude: "lib.h",
      source: "/out/src/lib.c",
      header: "/out/src/lib.h",
      // #2861: an output directory outside the project is its own tree
      sourceTree: "/out",
      headerTree: "/out",
      // #2151: only another project's file can be refused
      refusals: { source: [], header: [] },
      notGenerated: { source: false, header: false },
    });
  });

  // #2151: a refusal is of a file the run would write, and a source run writes
  // none, so the same text with the same settings is refused nothing
  describe("a file that is there, outside the run's project, that cnx did not generate", () => {
    const outside = { ...settings, outDir: "/out" };
    const TEXT = "void main() { }\n";

    function disk(): MockFileSystem {
      return new MockFileSystem()
        .addFile("/proj/src/app.cnx", TEXT)
        .addFile("/out/app.c", "/* written by hand */\n");
    }

    it("is refused to a run of files", () => {
      fs = disk();
      const anchor = RunAnchor.at(outside.input, null, outside, fs);
      const { graph } = Discover.run(
        { kind: "files" },
        anchor,
        outside,
        fs,
        [],
        noWorkspace(),
      );

      const refusals = graph.outputs.c.get("/proj/src/app.cnx")?.refusals;
      expect(refusals?.source).toHaveLength(1);
      expect(refusals?.source[0]).toContain("E0985");
      expect(refusals?.source[0]).toContain("'/out/app.c' is left as it is");
      // No file is at the header's place
      expect(refusals?.header).toEqual([]);
    });

    it("is not refused to a run of source text", () => {
      fs = disk();
      const anchor = RunAnchor.at(outside.input, null, outside, fs);
      const { graph } = Discover.run(
        { kind: "source", source: TEXT, sourcePath: "/proj/src/app.cnx" },
        anchor,
        outside,
        fs,
        [],
        noWorkspace(),
      );

      expect(graph.outputs.c.get("/proj/src/app.cnx")?.refusals).toEqual({
        source: [],
        header: [],
      });
    });
  });

  // #2272/#1473: a quoted include is spelled from where each generated file is
  // written, so a nested file's output does not depend on its entry
  it("spells a nested file's sibling include relative to its own output", async () => {
    fs = new MockFileSystem()
      .addFile("/proj/app.cnx", '#include "lib/a.cnx"\n\nvoid main() { }\n')
      .addFile("/proj/lib/a.cnx", '#include "b.cnx"\n\nu8 A <- 1;\n')
      .addFile("/proj/lib/b.cnx", "u8 B <- 2;\n");
    const split = {
      ...settings,
      input: "/proj/app.cnx",
      outDir: "/out/src",
      headerOutDir: "/out/include",
    };
    const anchor = RunAnchor.at(split.input, null, split, fs);
    const { graph } = Discover.run(
      { kind: "files" },
      anchor,
      split,
      fs,
      [],
      noWorkspace(),
    );

    const nested = graph.includes.c.get("/proj/lib/a.cnx");
    expect(nested?.headerIncludeDirectives.get("/proj/lib/b.cnx")).toBe(
      '#include "b.h"',
    );
    expect(nested?.userIncludes).toEqual(['#include "b.h"']);
    expect(nested?.includeRewrites.get("b.cnx")).toBe("../../include/lib/b.h");
    expect(nested?.generatedHeaderDirectory).toBe("/out/include/lib");
    expect(graph.outputs.c.get("/proj/lib/a.cnx")?.selfInclude).toBe(
      "../../include/lib/a.h",
    );
    expect(graph.includes.c.get("/proj/app.cnx")?.includeRewrites).toEqual(
      new Map([["lib/a.cnx", "../include/lib/a.h"]]),
    );
  });

  it("orders the files so each follows the files it includes", async () => {
    const { graph } = await discover(project());

    expect(graph.cnxFiles.map((file) => file.path)).toEqual([
      "/proj/src/lib.cnx",
      "/proj/src/app.cnx",
    ]);
  });

  it("carries each file's kind, its edges and the text it was read from", async () => {
    const { graph } = await discover(project());
    const byPath = new Map(graph.cnxFiles.map((file) => [file.path, file]));
    const app = byPath.get("/proj/src/app.cnx");
    const lib = byPath.get("/proj/src/lib.cnx");
    if (app === undefined || lib === undefined) {
      throw new Error("both files are discovered");
    }

    expect(app.discoveredFile.type).toBe(EFileType.Cnx);
    expect(app.cnxIncludes.map((include) => include.path)).toEqual([
      "/proj/src/lib.cnx",
    ]);
    expect(lib.cnxIncludes).toEqual([]);
    expect(app.source).toContain('#include "lib.cnx"');
    // The header is the file's edge to C, which is what E0426/E0427 decline on
    expect(app.includesForeignHeader).toBe(true);
    expect(lib.includesForeignHeader).toBe(false);
    expect(graph.headerFiles.map((header) => header.path)).toEqual([
      "/proj/src/board.h",
    ]);
  });

  it("records each file's include facts, in the order it visited them", async () => {
    const { graph } = await discover(project());

    // Visit order, not `cnxFiles`' dependency order (see `ISourceGraph`)
    expect([...graph.includes.c.keys()]).toEqual([
      "/proj/src/app.cnx",
      "/proj/src/lib.cnx",
    ]);
    const app = graph.includes.c.get("/proj/src/app.cnx");
    expect(app?.resolutions.get('#include "lib.cnx"')).toBe(
      "/proj/src/lib.cnx",
    );
    expect(app?.resolutions.get('#include "board.h"')).toBe(
      "/proj/src/board.h",
    );
    expect(app?.quotedIncludeDirectory).toBe("/proj/src");
    expect(app?.includeRewrites.get("lib.cnx")).toBe("lib.h");
  });

  // #1881: C includes are textual, so a header a file includes brings in the
  // headers it includes; another `.cnx` file's headers are not brought in
  it("keeps the headers a file's own C includes bring in, nested ones too", async () => {
    const { graph } = await discover(
      project()
        .addFile("/proj/src/board.h", '#include "pins.h"\n#define LED 13\n')
        .addFile("/proj/src/pins.h", "typedef unsigned pin_t;\n")
        .addFile("/proj/src/lib.cnx", '#include "hw.h"\nu32 one <- 1;\n')
        .addFile("/proj/src/hw.h", "void hw(void);\n"),
    );

    const reached = (path: string) =>
      [...(graph.includes.c.get(path)?.cHeaderPaths ?? [])].sort();
    expect(reached("/proj/src/app.cnx")).toEqual([
      "/proj/src/board.h",
      "/proj/src/pins.h",
    ]);
    expect(reached("/proj/src/lib.cnx")).toEqual(["/proj/src/hw.h"]);
  });

  it("carries the anchor's facts", async () => {
    const { graph } = await discover(project());

    expect(graph.anchor).toEqual({
      directory: "/proj/src",
      projectRoot: undefined,
      // #2151: every file is the run's own
      otherProjectPaths: new Map(),
      defines: { BOARD: "uno" },
      platformio: null,
      configuredCompiler: null,
      configuredCompilerPath: null,
      compileDatabase: null,
      charFlag: null,
    });
  });

  it("is frozen when discovery ends", async () => {
    const { graph } = await discover(project());

    expect(Object.isFrozen(graph)).toBe(true);
    expect(Object.isFrozen(graph.cnxFiles)).toBe(true);
    expect(graph.cnxFiles.every((file) => Object.isFrozen(file))).toBe(true);
    expect(Object.isFrozen(graph.headerFiles)).toBe(true);
    expect(Object.isFrozen(graph.includeSearchPaths)).toBe(true);
    expect(
      [...graph.includes.c.values()].every((facts) => Object.isFrozen(facts)),
    ).toBe(true);
    expect(Object.isFrozen(graph.anchor)).toBe(true);
  });

  it("is frozen all the way down, not just the records (#1444 review)", async () => {
    const { graph } = await discover(project());
    const app = graph.cnxFiles.find(
      (file) => file.path === "/proj/src/app.cnx",
    );

    expect(Object.isFrozen(app?.discoveredFile)).toBe(true);
    expect(Object.isFrozen(app?.cnxIncludes)).toBe(true);
    expect(Object.isFrozen(app?.cnxIncludes[0])).toBe(true);
    expect(Object.isFrozen(graph.headerFiles[0])).toBe(true);
    // The `RunAnchor`'s own object, which the next run at this anchor reuses
    expect(Object.isFrozen(graph.anchor.defines)).toBe(true);
  });

  it("has no files when the entry is not cnx", async () => {
    const fs = new MockFileSystem().addFile("/proj/src/readme.txt", "hello");
    const warnings: string[] = [];
    const notCnx = { ...settings, input: "/proj/src/readme.txt" };

    const { graph } = Discover.run(
      { kind: "files" },
      RunAnchor.at(notCnx.input, null, notCnx, fs),
      notCnx,
      fs,
      warnings,
      noWorkspace(),
    );

    expect(graph.cnxFiles).toEqual([]);
    expect(graph.includes.c.size).toBe(0);
  });

  // #985, ADR-010: C inlines a header's own includes, so one the walk finds
  // nowhere is on the compiler's own path, and 1.2 reads the unit whole for
  // what it declares -- as for a system header a `.cnx` names itself.
  describe("whether the header unit searches the compiler's own path", () => {
    function relaying(include: string): MockFileSystem {
      return new MockFileSystem()
        .addFile("/proj/src/app.cnx", '#include "relay.h"\n\nvoid main() { }\n')
        .addFile("/proj/src/relay.h", `#include ${include}\n`)
        .addFile("/proj/src/found.h", "#define FOUND 1\n");
    }

    it("searches it when a header includes one the walk found nowhere", async () => {
      const { graph } = await discover(relaying("<stdlib.h>"));

      expect(graph.headerUnit.unresolvedSystem).toEqual([]);
      expect(graph.headerUnit.searchesSystemPath).toBe(true);
    });

    it("does not when the walk found every header a header includes", async () => {
      const { graph } = await discover(relaying('"found.h"'));

      expect(graph.headerUnit.searchesSystemPath).toBe(false);
    });

    it("searches it when the file names an unresolved system header itself", async () => {
      const { graph } = await discover(
        new MockFileSystem().addFile(
          "/proj/src/app.cnx",
          "#include <stdlib.h>\n\nvoid main() { }\n",
        ),
      );

      expect(graph.headerUnit.unresolvedSystem).toEqual(["<stdlib.h>"]);
      expect(graph.headerUnit.searchesSystemPath).toBe(true);
    });
  });

  // #2745: a header the run writes is decided by the run, not by whatever an
  // earlier run left on disk, so a header that includes one is discovered
  // the same whether the file is absent, current or stale
  describe("a header that includes one the run writes", () => {
    const generated = (body: string): string =>
      `#ifndef LIB_H\n#define LIB_H\n/**\n * generated by cnx from: lib.cnx\n */\n${body}#endif\n`;

    function including(written: string | null): MockFileSystem {
      const files = new MockFileSystem()
        .addFile(
          "/proj/src/app.cnx",
          '#include "lib.cnx"\n#include "hand.h"\n\nvoid main() { }\n',
        )
        .addFile("/proj/src/lib.cnx", "u32 twice(u32 v) { return v * 2; }\n")
        .addFile(
          "/proj/src/hand.h",
          '#ifndef HAND_H\n#define HAND_H\n#include "lib.h"\nunsigned hand(void);\n#endif\n',
        );
      return written === null
        ? files
        : files.addFile("/proj/src/lib.h", written);
    }

    /** As the CLI runs it: each file's output beside it */
    function discoverBeside(files: MockFileSystem): {
      graph: ISourceGraph;
      warnings: string[];
    } {
      fs = files;
      const warnings: string[] = [];
      const beside = { ...settings, outDir: "/proj/src" };
      const { graph } = Discover.run(
        { kind: "files" },
        RunAnchor.at(beside.input, null, beside, fs),
        beside,
        fs,
        warnings,
        noWorkspace(),
      );
      return { graph, warnings };
    }

    it("discovers one graph whether that header is absent, current or stale", () => {
      const absent = discoverBeside(including(null));
      const current = discoverBeside(
        including(generated("uint32_t twice(uint32_t v);\n")),
      );
      const stale = discoverBeside(
        including(generated("#define LIB_FEATURE 1\n")),
      );

      expect(absent.warnings).toEqual([]);
      expect(current).toEqual(absent);
      expect(stale).toEqual(absent);
      expect(absent.graph.writtenHeaders.paths).toEqual(
        expect.arrayContaining(["/proj/src/lib.h", "/proj/src/lib.hpp"]),
      );
      expect([...absent.graph.writtenHeaders.includers.keys()]).toEqual([
        "/proj/src/hand.h",
      ]);
    });

    it("names every header whose includes reach one, at any depth, and no other", () => {
      const { graph } = discoverBeside(
        including(null)
          .addFile(
            "/proj/src/app.cnx",
            '#include "lib.cnx"\n#include "top.h"\n#include "plain.h"\n\nvoid main() { }\n',
          )
          .addFile("/proj/src/top.h", '#include "outer.h"\n')
          .addFile("/proj/src/outer.h", '#include "hand.h"\n')
          .addFile("/proj/src/plain.h", "unsigned plain(void);\n"),
      );

      expect([...graph.writtenHeaders.includers.keys()].sort()).toEqual([
        "/proj/src/hand.h",
        "/proj/src/outer.h",
        "/proj/src/top.h",
      ]);
      const hand = graph.writtenHeaders.includers.get("/proj/src/hand.h");
      expect(hand?.includes).toEqual([
        {
          directive: expect.objectContaining({ line: 3, name: "include" }),
          path: "lib.h",
          isLocal: true,
          target: "/proj/src/lib.h",
        },
      ]);
    });

    it("resolves the unit's includes as its compile finds them, one the run writes too", () => {
      const { graph } = discoverBeside(
        including(null).addFile(
          "/proj/src/app.cnx",
          '#include "lib.cnx"\n#include "hand.h"\n#include "lib.h"\n#include <stdio.h>\n\nvoid main() { }\n',
        ),
      );

      expect(graph.includeSearchPaths).toContain("/proj/src");
      expect(Object.fromEntries(graph.headerUnit.resolutions)).toEqual({
        '#include "hand.h"': "/proj/src/hand.h",
        '#include "lib.h"': "/proj/src/lib.h",
        "#include <stdio.h>": null,
      });
    });
  });

  describe("the cross compiler variable (#2166)", () => {
    function run(input: TTranspileInput = { kind: "files" }) {
      fs = project();
      return Discover.run(
        input,
        RunAnchor.at(settings.input, null, settings, fs),
        settings,
        fs,
        [],
        noWorkspace(),
      );
    }

    it("names the compiler CNX_CROSS_COMPILER sets", () => {
      process.env.CNX_CROSS_COMPILER = "xtensa-esp32-elf-gcc";

      const { graph, errors } = run();

      expect(errors).toEqual([]);
      expect(graph.anchor.configuredCompiler).toBe("xtensa-esp32-elf-gcc");
    });

    it("names none when it is empty", () => {
      process.env.CNX_CROSS_COMPILER = "";

      expect(run().graph.anchor.configuredCompiler).toBeNull();
    });
  });

  // ADR-015: a long-lived run (an editor's) reads the build as it is now
  describe("the compile database a later run at the same anchor reads", () => {
    /** One entry, compiling `file` */
    function database(file: string): string {
      return JSON.stringify([
        { directory: "/proj", file, command: `gcc -c ${file}` },
      ]);
    }

    function files(anchor: IRunAnchor): string[] {
      return anchor.compileCommands.map((command) => command.file);
    }

    function configured(): MockFileSystem {
      return project().addFile("/proj/cnx.config.json", "{}");
    }

    it("is the one it read while that is unchanged", () => {
      fs = configured().addFile(
        "/proj/compile_commands.json",
        database("/proj/a.c"),
        1,
      );
      const first = RunAnchor.at(settings.input, null, settings, fs);

      expect(RunAnchor.at(settings.input, first, settings, fs)).toBe(first);
    });

    it("is read again once it is written", () => {
      fs = configured().addFile(
        "/proj/compile_commands.json",
        database("/proj/a.c"),
        1,
      );
      const first = RunAnchor.at(settings.input, null, settings, fs);
      fs.addFile("/proj/compile_commands.json", database("/proj/b.c"), 2);

      const next = RunAnchor.at(settings.input, first, settings, fs);

      expect(files(first)).toEqual(["/proj/a.c"]);
      expect(files(next)).toEqual(["/proj/b.c"]);
    });

    it("is read again once it is written, from another anchor too", () => {
      fs = configured().addFile(
        "/proj/compile_commands.json",
        database("/proj/a.c"),
        1,
      );
      const first = RunAnchor.at(settings.input, null, settings, fs);
      fs.addFile("/proj/compile_commands.json", database("/proj/b.c"), 2);

      const next = RunAnchor.at("/proj/src/lib.cnx", first, settings, fs);

      expect(files(next)).toEqual(["/proj/b.c"]);
    });

    it("is read once it is created", () => {
      fs = configured();
      const first = RunAnchor.at(settings.input, null, settings, fs);
      fs.addFile("/proj/compile_commands.json", database("/proj/a.c"), 1);

      const next = RunAnchor.at(settings.input, first, settings, fs);

      expect(files(first)).toEqual([]);
      expect(files(next)).toEqual(["/proj/a.c"]);
    });

    it("is none once it is removed", () => {
      fs = configured().addFile(
        "/proj/compile_commands.json",
        database("/proj/a.c"),
        1,
      );
      const first = RunAnchor.at(settings.input, null, settings, fs);
      fs.unlink("/proj/compile_commands.json");

      const next = RunAnchor.at(settings.input, first, settings, fs);

      expect(files(next)).toEqual([]);
    });
  });

  // ADR-010: a build that writes its database elsewhere names it in the config
  describe("the compile database the config names", () => {
    const CONFIG = "/proj/cnx.config.json";
    const naming = (written: unknown) => ({
      ...settings,
      compileCommands: {
        path: typeof written === "string" ? `/proj/${written}` : null,
        written: JSON.stringify(written),
        namedIn: CONFIG,
      },
    });
    const entry = (file: string) =>
      JSON.stringify([{ directory: "/proj", file, command: `gcc -c ${file}` }]);

    function withConfig(): MockFileSystem {
      return project().addFile(
        CONFIG,
        '{\n  "output": "out",\n  "compileCommands": "build/cc.json"\n}\n',
      );
    }

    it("is read in place of the root's", () => {
      fs = withConfig()
        .addFile("/proj/compile_commands.json", entry("/proj/root.c"))
        .addFile("/proj/build/cc.json", entry("/proj/built.c"));

      const anchor = RunAnchor.at(
        settings.input,
        null,
        naming("build/cc.json"),
        fs,
      );

      expect(anchor.compileCommands.map((command) => command.file)).toEqual([
        "/proj/built.c",
      ]);
      expect(anchor.compileDatabase).toBe("/proj/build/cc.json");
      expect(anchor.databaseError).toBeNull();
    });

    it("stops the run at the config's line when it is not there, a root database or none", () => {
      fs = withConfig().addFile(
        "/proj/compile_commands.json",
        entry("/proj/root.c"),
      );

      const anchor = RunAnchor.at(
        settings.input,
        null,
        naming("build/cc.json"),
        fs,
      );

      expect(anchor.compileCommands).toEqual([]);
      expect(anchor.databaseError).toMatchObject({
        sourcePath: CONFIG,
        line: 3,
        column: 2,
        message: expect.stringContaining(
          "E0973]: 'compileCommands' names the compile database \"build/cc.json\", which is not there",
        ),
      });
    });

    it("is not taken for another database written in the same instant", () => {
      fs = withConfig()
        .addFile("/proj/build/cc.json", entry("/proj/a.c"), 1)
        .addFile("/proj/out/cc.json", entry("/proj/b.c"), 1);
      const first = RunAnchor.at(
        settings.input,
        null,
        naming("build/cc.json"),
        fs,
      );

      const next = RunAnchor.at(
        settings.input,
        first,
        naming("out/cc.json"),
        fs,
      );

      expect(next.compileCommands.map((command) => command.file)).toEqual([
        "/proj/b.c",
      ]);
    });

    it("stops the run when its value is not a path", () => {
      fs = withConfig();

      expect(
        RunAnchor.at(settings.input, null, naming(7), fs).databaseError
          ?.message,
      ).toContain("'compileCommands' is 7, which is not a path");
    });

    it("is read again once it is written", () => {
      fs = withConfig().addFile("/proj/build/cc.json", entry("/proj/a.c"), 1);
      const first = RunAnchor.at(
        settings.input,
        null,
        naming("build/cc.json"),
        fs,
      );
      fs.addFile("/proj/build/cc.json", entry("/proj/b.c"), 2);

      const next = RunAnchor.at(
        settings.input,
        first,
        naming("build/cc.json"),
        fs,
      );

      expect(next.compileCommands.map((command) => command.file)).toEqual([
        "/proj/b.c",
      ]);
    });

    it("names no database read, and no error, with neither a config's nor the root's", () => {
      fs = project().addFile("/proj/cnx.config.json", "{}");

      const anchor = RunAnchor.at(settings.input, null, settings, fs);

      expect(anchor.compileDatabase).toBeNull();
      expect(anchor.databaseError).toBeNull();
    });

    it("reports a root database that cannot be used where it goes wrong", () => {
      fs = project()
        .addFile("/proj/cnx.config.json", "{}")
        .addFile("/proj/compile_commands.json", '[\n  {"file": 1}\n]');

      expect(
        RunAnchor.at(settings.input, null, settings, fs).databaseError,
      ).toMatchObject({
        sourcePath: "/proj/compile_commands.json",
        line: 2,
        column: 2,
      });
    });
  });

  // #1542 ruling 10: the flag travels from the database to the graph so
  // `HeaderCompiler.of` can put it in the configured compiler's probe argv
  // -- `__CHAR_UNSIGNED__` follows the flag, not the machine's default.
  describe("the compile database's plain-char signedness flag", () => {
    /** The project, with the files its compile databases list */
    function built(): MockFileSystem {
      return project()
        .addFile("/proj/src/app.c", "void app(void) { }\n")
        .addFile("/proj/src/other.c", "void other(void) { }\n")
        .addFile("/proj/src/helper.cpp", "void helper() { }\n");
    }

    it("carries it, last entry winning", () => {
      delete process.env.CNX_CROSS_COMPILER;
      fs = built().addFile("/usr/bin/gcc", "");
      fs.addFile("/proj/cnx.config.json", "{}");
      fs.addFile(
        "/proj/compile_commands.json",
        JSON.stringify([
          {
            directory: "/proj",
            file: "/proj/src/app.c",
            command: "gcc -fsigned-char -c /proj/src/app.c",
          },
          {
            directory: "/proj",
            file: "/proj/src/other.c",
            arguments: ["gcc", "-funsigned-char", "-c", "/proj/src/other.c"],
          },
        ]),
      );

      const { graph, errors } = Discover.run(
        { kind: "files" },
        RunAnchor.at(settings.input, null, settings, fs),
        settings,
        fs,
        [],
        noWorkspace(),
      );

      expect(errors).toEqual([]);
      expect(graph.anchor.configuredCompiler).toBe("gcc");
      expect(graph.anchor.charFlag).toBe("-funsigned-char");
    });

    // The flag was written for the database's command line. `CNX_CROSS_
    // COMPILER` replaces the driver that line named, and the replacement
    // brings its own defaults -- a foreign flag would misreport the
    // replacement to its own probe.
    it("names none when the variable replaced the database's driver", () => {
      process.env.CNX_CROSS_COMPILER = "xtensa-esp32-elf-gcc";
      try {
        fs = built();
        fs.addFile("/proj/cnx.config.json", "{}");
        fs.addFile(
          "/proj/compile_commands.json",
          JSON.stringify([
            {
              directory: "/proj",
              file: "/proj/src/app.c",
              command: "gcc -funsigned-char -c /proj/src/app.c",
            },
          ]),
        );

        const { graph, errors } = Discover.run(
          { kind: "files" },
          RunAnchor.at(settings.input, null, settings, fs),
          settings,
          fs,
          [],
          noWorkspace(),
        );

        // ADR-010: the override names another compiler, so the database's
        // entries are foreign to the run, and cnx runs none of them
        expect(errors.map((error) => error.message)).toEqual([
          expect.stringContaining("error[E0974]: cnx will not run entry 1"),
        ]);
        expect(graph.anchor.configuredCompiler).toBe("xtensa-esp32-elf-gcc");
        expect(graph.anchor.charFlag).toBeNull();
      } finally {
        delete process.env.CNX_CROSS_COMPILER;
      }
    });

    // A same-driver override is the same compiler's build: the option the
    // database wrote for that driver still decides its plain `char`.
    it("keeps it when the variable names the database's own driver", () => {
      fs = built();
      fs.addFile("/proj/cnx.config.json", "{}");
      fs.addFile(
        "/proj/compile_commands.json",
        JSON.stringify([
          {
            directory: "/proj",
            file: "/proj/src/app.c",
            command: "gcc -funsigned-char -c /proj/src/app.c",
          },
        ]),
      );
      process.env.CNX_CROSS_COMPILER = "gcc";
      try {
        const { graph, errors } = Discover.run(
          { kind: "files" },
          RunAnchor.at(settings.input, null, settings, fs),
          settings,
          fs,
          [],
          noWorkspace(),
        );

        expect(errors).toEqual([]);
        expect(graph.anchor.configuredCompiler).toBe("gcc");
        expect(graph.anchor.charFlag).toBe("-funsigned-char");
      } finally {
        delete process.env.CNX_CROSS_COMPILER;
      }
    });

    // One build's C and C++ commands: the probe runs the database's selected
    // driver, and only that driver's own commands' flags decide its plain
    // `char` -- a flag on a later command from another driver must not
    // travel to the graph as the selected driver's answer.
    it("keeps the flag with the driver whose command set it", () => {
      delete process.env.CNX_CROSS_COMPILER;
      fs = built().addFile("/usr/bin/gcc", "");
      fs.addFile("/proj/cnx.config.json", "{}");
      fs.addFile(
        "/proj/compile_commands.json",
        JSON.stringify([
          {
            directory: "/proj",
            file: "/proj/src/app.c",
            command: "gcc -funsigned-char -c /proj/src/app.c",
          },
          {
            directory: "/proj",
            file: "/proj/src/helper.cpp",
            command: "g++ -fsigned-char -c /proj/src/helper.cpp",
          },
        ]),
      );

      const { graph, errors } = Discover.run(
        { kind: "files" },
        RunAnchor.at(settings.input, null, settings, fs),
        settings,
        fs,
        [],
        noWorkspace(),
      );

      expect(errors).toEqual([]);
      expect(graph.anchor.configuredCompiler).toBe("gcc");
      // gcc's own command set unsigned; the g++ entry's opposite flag is no
      // answer for gcc's probe.
      expect(graph.anchor.charFlag).toBe("-funsigned-char");
    });

    // One binary, two spellings: the database's argv[0] is the absolute
    // path, the override repeats it as the bare name the shell resolves
    // along PATH. Only a replacement naming a DIFFERENT compiler brings
    // its own defaults -- dropping the flag for the same compiler would
    // misreport its signedness to its own probe.
    it("keeps it when the override resolves to the database's binary", () => {
      const savedPath = process.env.PATH;
      delete process.env.CNX_CROSS_COMPILER;
      process.env.PATH = "/usr/bin";
      try {
        fs = built();
        fs.addFile("/proj/cnx.config.json", "{}");
        fs.addFile(
          "/proj/compile_commands.json",
          JSON.stringify([
            {
              directory: "/proj",
              file: "/proj/src/app.c",
              command:
                "/usr/bin/arm-none-eabi-gcc -fsigned-char -c /proj/src/app.c",
            },
          ]),
        );
        fs.addFile("/usr/bin/arm-none-eabi-gcc", "");
        process.env.CNX_CROSS_COMPILER = "arm-none-eabi-gcc";

        const { graph, errors } = Discover.run(
          { kind: "files" },
          RunAnchor.at(settings.input, null, settings, fs),
          settings,
          fs,
          [],
          noWorkspace(),
        );

        expect(errors).toEqual([]);
        expect(graph.anchor.configuredCompiler).toBe("arm-none-eabi-gcc");
        expect(graph.anchor.charFlag).toBe("-fsigned-char");
      } finally {
        delete process.env.CNX_CROSS_COMPILER;
        if (savedPath === undefined) delete process.env.PATH;
        else process.env.PATH = savedPath;
      }
    });

    // Debian's alternatives: the database and the override name two symlinks
    // (`/usr/bin/cc`, `/usr/bin/gcc`) that point at one real compiler. One
    // compiler, so the flag it recorded for its own commands still travels.
    it("keeps it when the two spellings are links to one compiler", () => {
      const savedPath = process.env.PATH;
      delete process.env.CNX_CROSS_COMPILER;
      process.env.PATH = "/usr/bin";
      process.env.CNX_CROSS_COMPILER = "gcc";
      try {
        fs = built();
        fs.addFile("/proj/cnx.config.json", "{}");
        fs.addFile(
          "/proj/compile_commands.json",
          JSON.stringify([
            {
              directory: "/proj",
              file: "/proj/src/app.c",
              command: "/usr/bin/cc -funsigned-char -c /proj/src/app.c",
            },
          ]),
        );
        fs.addFile("/usr/bin/gcc-13", "");
        fs.addSymlink("/usr/bin/cc", "/usr/bin/gcc-13");
        fs.addSymlink("/usr/bin/gcc", "/usr/bin/gcc-13");

        const { graph, errors } = Discover.run(
          { kind: "files" },
          RunAnchor.at(settings.input, null, settings, fs),
          settings,
          fs,
          [],
          noWorkspace(),
        );

        expect(errors).toEqual([]);
        expect(graph.anchor.configuredCompiler).toBe("gcc");
        expect(graph.anchor.charFlag).toBe("-funsigned-char");
      } finally {
        delete process.env.CNX_CROSS_COMPILER;
        if (savedPath === undefined) delete process.env.PATH;
        else process.env.PATH = savedPath;
      }
    });

    // Two compiler-named links reach one ccache, but ccache runs the
    // compiler its invoked name names: one file is not one compiler there,
    // so the database's gcc flag must fail closed on a clang override.
    it("names none when both spellings reach one name-dispatching binary", () => {
      const savedPath = process.env.PATH;
      delete process.env.CNX_CROSS_COMPILER;
      process.env.PATH = "/usr/lib/ccache";
      process.env.CNX_CROSS_COMPILER = "/usr/lib/ccache/clang";
      try {
        fs = built();
        fs.addFile("/proj/cnx.config.json", "{}");
        fs.addFile(
          "/proj/compile_commands.json",
          JSON.stringify([
            {
              directory: "/proj",
              file: "/proj/src/app.c",
              command: "/usr/lib/ccache/gcc -funsigned-char -c /proj/src/app.c",
            },
          ]),
        );
        fs.addFile("/usr/local/bin/ccache", "");
        fs.addSymlink("/usr/lib/ccache/gcc", "/usr/local/bin/ccache");
        fs.addSymlink("/usr/lib/ccache/clang", "/usr/local/bin/ccache");

        const { graph, errors } = Discover.run(
          { kind: "files" },
          RunAnchor.at(settings.input, null, settings, fs),
          settings,
          fs,
          [],
          noWorkspace(),
        );

        // ADR-010: the override names another compiler, so the database's
        // entries are foreign to the run, and cnx runs none of them
        expect(errors.map((error) => error.message)).toEqual([
          expect.stringContaining("error[E0974]: cnx will not run entry 1"),
        ]);
        expect(graph.anchor.configuredCompiler).toBe("/usr/lib/ccache/clang");
        // gcc's flag is no answer for the clang ccache will exec.
        expect(graph.anchor.charFlag).toBeNull();
      } finally {
        delete process.env.CNX_CROSS_COMPILER;
        if (savedPath === undefined) delete process.env.PATH;
        else process.env.PATH = savedPath;
      }
    });

    // Debian's ccache: the database's cc link and a bare gcc override reach
    // one GCC once the dispatcher hides its own directory, so the flag
    // belongs to the probe -- the negative case above must not over-drop.
    it("keeps it across ccache's cc and gcc names when PATH names one GCC", () => {
      const savedPath = process.env.PATH;
      delete process.env.CNX_CROSS_COMPILER;
      process.env.PATH = "/usr/lib/ccache:/usr/bin";
      process.env.CNX_CROSS_COMPILER = "gcc";
      try {
        fs = built();
        fs.addFile("/proj/cnx.config.json", "{}");
        fs.addFile(
          "/proj/compile_commands.json",
          JSON.stringify([
            {
              directory: "/proj",
              file: "/proj/src/app.c",
              command: "/usr/lib/ccache/cc -fsigned-char -c /proj/src/app.c",
            },
          ]),
        );
        fs.addFile("/usr/bin/gcc", "");
        fs.addSymlink("/usr/bin/cc", "/usr/bin/gcc");
        fs.addFile("/usr/local/bin/ccache", "");
        fs.addSymlink("/usr/lib/ccache/cc", "/usr/local/bin/ccache");
        fs.addSymlink("/usr/lib/ccache/gcc", "/usr/local/bin/ccache");

        const { graph, errors } = Discover.run(
          { kind: "files" },
          RunAnchor.at(settings.input, null, settings, fs),
          settings,
          fs,
          [],
          noWorkspace(),
        );

        expect(errors).toEqual([]);
        expect(graph.anchor.configuredCompiler).toBe("gcc");
        expect(graph.anchor.charFlag).toBe("-fsigned-char");
      } finally {
        delete process.env.CNX_CROSS_COMPILER;
        if (savedPath === undefined) delete process.env.PATH;
        else process.env.PATH = savedPath;
      }
    });

    // Two toolchains carry the same basename: the shell -- and so the probe
    // -- would run PATH's first hit, which is not the binary the database
    // named. Different binaries, so the replacement brings its own defaults.
    it("drops it when the override resolves to another binary on PATH", () => {
      const savedPath = process.env.PATH;
      delete process.env.CNX_CROSS_COMPILER;
      process.env.PATH = "/opt/older:/usr/bin";
      try {
        fs = built();
        fs.addFile("/proj/cnx.config.json", "{}");
        fs.addFile(
          "/proj/compile_commands.json",
          JSON.stringify([
            {
              directory: "/proj",
              file: "/proj/src/app.c",
              command:
                "/usr/bin/arm-none-eabi-gcc -funsigned-char -c /proj/src/app.c",
            },
          ]),
        );
        fs.addFile("/opt/older/arm-none-eabi-gcc", "");
        fs.addFile("/usr/bin/arm-none-eabi-gcc", "");
        process.env.CNX_CROSS_COMPILER = "arm-none-eabi-gcc";

        const { graph, errors } = Discover.run(
          { kind: "files" },
          RunAnchor.at(settings.input, null, settings, fs),
          settings,
          fs,
          [],
          noWorkspace(),
        );

        // ADR-010: the override names another compiler, so the database's
        // entries are foreign to the run, and cnx runs none of them
        expect(errors.map((error) => error.message)).toEqual([
          expect.stringContaining("error[E0974]: cnx will not run entry 1"),
        ]);
        expect(graph.anchor.configuredCompiler).toBe("arm-none-eabi-gcc");
        expect(graph.anchor.charFlag).toBeNull();
      } finally {
        delete process.env.CNX_CROSS_COMPILER;
        if (savedPath === undefined) delete process.env.PATH;
        else process.env.PATH = savedPath;
      }
    });

    // Neither name resolves to a file the run can see: a failed lookup is
    // no evidence two names differ, and inventing equality would keep a
    // foreign compiler's flag. Only the exact spelling decides there.
    it("falls back to the exact spelling when neither resolves to a file", () => {
      const savedPath = process.env.PATH;
      delete process.env.CNX_CROSS_COMPILER;
      process.env.PATH = "/usr/bin";
      try {
        fs = built();
        fs.addFile("/proj/cnx.config.json", "{}");
        fs.addFile(
          "/proj/compile_commands.json",
          JSON.stringify([
            {
              directory: "/proj",
              file: "/proj/src/app.c",
              command: "/usr/bin/gcc -funsigned-char -c /proj/src/app.c",
            },
          ]),
        );
        // No /usr/bin/gcc in the run's filesystem.
        process.env.CNX_CROSS_COMPILER = "gcc";

        const { graph, errors } = Discover.run(
          { kind: "files" },
          RunAnchor.at(settings.input, null, settings, fs),
          settings,
          fs,
          [],
          noWorkspace(),
        );

        // ADR-010: the override names another compiler, so the database's
        // entries are foreign to the run, and cnx runs none of them
        expect(errors.map((error) => error.message)).toEqual([
          expect.stringContaining("error[E0974]: cnx will not run entry 1"),
        ]);
        expect(graph.anchor.charFlag).toBeNull();
      } finally {
        delete process.env.CNX_CROSS_COMPILER;
        if (savedPath === undefined) delete process.env.PATH;
        else process.env.PATH = savedPath;
      }
    });
  });

  // #2221 review: the root is walked again on every run, so a marker created
  // between runs moves it, and an unchanged root keeps the anchor
  // ADR-015: what a framework's files call is read from the files the
  // database builds, which 1.1 reads so that no later pass reads the disk
  describe("the files the compile database builds", () => {
    function sourcesOf(
      files: MockFileSystem,
      driverOf: (file: string) => string = () => "cc",
    ): ISourceGraph["compileSources"] {
      const run = runOf(files, driverOf);
      expect(run.errors).toEqual([]);
      return run.graph.compileSources;
    }

    /** The run over `files`, whose database compiles each file with `driverOf` it */
    function runOf(
      files: MockFileSystem,
      driverOf: (file: string) => string,
    ): ReturnType<typeof Discover.run> {
      const entry = (file: string) => ({
        directory: "/proj",
        file,
        command: `${driverOf(file)} -c ${file}`,
      });
      fs = files
        .addFile("/usr/bin/cc", "")
        .addFile("/proj/cnx.config.json", "{}")
        .addFile(
          "/proj/compile_commands.json",
          JSON.stringify(
            [
              "core/main.cpp",
              "core/gone.cpp",
              "build/other.c",
              "src/app.cpp",
              "src/lib.c",
            ].map(entry),
          ),
        );
      // The run writes beside each source
      const writing = { ...settings, outDir: "/proj/src" };
      return Discover.run(
        { kind: "files" },
        RunAnchor.at(writing.input, null, writing, fs),
        writing,
        fs,
        [],
        noWorkspace(),
      );
    }

    it("carries each one's text, and none this run generates", () => {
      const generated = `/**\n${GeneratedBanner.line("other.cnx")}\n */\nvoid setup(void) { }\n`;
      const sources = sourcesOf(
        project()
          .addFile("/proj/core/main.cpp", "int main() { setup(); }\n")
          .addFile("/proj/core/gone.cpp", "void gone() { }\n")
          .addFile("/proj/build/other.c", generated)
          .addFile("/proj/src/app.cpp", "stale\n")
          .addFile("/proj/src/lib.c", "stale\n"),
      );

      expect(sources.map((source) => [source.file, source.text])).toEqual([
        ["/proj/core/main.cpp", "int main() { setup(); }\n"],
        ["/proj/core/gone.cpp", "void gone() { }\n"],
        ["/proj/build/other.c", generated],
      ]);
      expect(sources[0].arguments).toEqual(["cc", "-c", "core/main.cpp"]);
      // ADR-010: the file the run's compiler is, found once, is the one run
      expect(sources.map((source) => source.driver)).toEqual([
        "/usr/bin/cc",
        "/usr/bin/cc",
        "/usr/bin/cc",
      ]);
    });

    it("stops the run at the first file that is not there, naming its entry (ADR-010)", () => {
      const run = runOf(
        project().addFile("/proj/core/main.cpp", "int main() { setup(); }\n"),
        () => "cc",
      );

      expect(run.errors).toEqual([
        {
          sourcePath: "/proj/compile_commands.json",
          line: 1,
          column: 78,
          message:
            "error[E0975]: cnx cannot read entry 2 of this compile database: its file 'core/gone.cpp' is not there",
          helpText: expect.stringContaining("(ADR-010)"),
          severity: "error",
        },
      ]);
      expect(run.graph.compileSources.map((source) => source.file)).toEqual([
        "/proj/core/main.cpp",
      ]);
    });

    it("says a file that is there cannot be read", () => {
      const run = runOf(
        project()
          .addFile("/proj/core/main.cpp", "int main() { setup(); }\n")
          .addDirectory("/proj/core/gone.cpp")
          .addFile("/proj/build/other.c", "void other(void) { }\n"),
        () => "cc",
      );

      expect(run.errors.map((error) => error.message)).toEqual([
        "error[E0975]: cnx cannot read entry 2 of this compile database: its file 'core/gone.cpp' cannot be read",
      ]);
    });

    it("refuses a file the build compiles with a compiler the run does not trust, before running any (ADR-010)", () => {
      const run = runOf(
        project()
          .addFile("/proj/core/main.cpp", "int main() { setup(); }\n")
          .addFile("/proj/core/gone.cpp", "void gone() { }\n")
          .addFile("/proj/tools/other-cc", "#!/bin/sh\n"),
        (file) => (file === "core/gone.cpp" ? "./tools/other-cc" : "cc"),
      );

      expect(run.errors).toEqual([
        {
          sourcePath: "/proj/compile_commands.json",
          line: 1,
          column: 78,
          message:
            "error[E0974]: cnx will not run entry 2 of this compile database: its compiler './tools/other-cc' is neither the run's compiler 'cc' nor its C or C++ counterpart",
          helpText: expect.stringContaining("(ADR-010)"),
          severity: "error",
        },
      ]);
    });

    it("refuses, naming it, an option a file's command passes that cnx does not know to be safe to run (ADR-010)", () => {
      const run = runOf(
        project().addFile("/proj/core/main.cpp", "int main() { setup(); }\n"),
        (file) => (file === "build/other.c" ? "cc -B/tmp/passes/" : "cc"),
      );

      expect(run.errors.map((error) => error.message)).toEqual([
        "error[E0974]: cnx will not run entry 3 of this compile database: it passes '-B/tmp/passes/', an option cnx does not know to be safe to run",
      ]);
    });

    it("refuses the database's compiler where no PATH directory or toolchain folder holds it, and counts the rest (ADR-010)", () => {
      const run = runOf(
        project()
          .addFile("/proj/core/main.cpp", "int main() { setup(); }\n")
          .addFile("/proj/tools/cc", "#!/bin/sh\n"),
        () => "./tools/cc",
      );

      expect(run.errors.map((error) => error.message)).toEqual([
        "error[E0974]: cnx will not run entry 1 of this compile database: its compiler './tools/cc' is in no directory on PATH and no known toolchain folder",
      ]);
      expect(run.errors[0].helpText).toContain("Put its folder on PATH");
    });

    it("has none without a compile database", async () => {
      const { graph } = await discover(project());

      expect(graph.compileSources).toEqual([]);
    });
  });

  describe("the anchor's project root across runs", () => {
    it("follows a marker created between runs, at the same anchor", () => {
      fs = project();
      const anchor = RunAnchor.at(settings.input, null, settings, fs);
      const first = Discover.run(
        { kind: "files" },
        anchor,
        settings,
        fs,
        [],
        noWorkspace(),
      );
      fs.addFile("/proj/cnx.config.json", "{}");

      const second = Discover.run(
        { kind: "files" },
        first.anchor,
        settings,
        fs,
        [],
        noWorkspace(),
      );

      expect(first.errors).toEqual([]);
      expect(second.errors).toEqual([]);
      expect(first.anchor.projectRoot).toBeUndefined();
      expect(second.anchor.projectRoot).toBe("/proj");
    });

    it("keeps the anchor while its project root is unchanged", () => {
      fs = project().addFile("/proj/cnx.config.json", "{}");
      const anchor = RunAnchor.at(settings.input, null, settings, fs);
      const first = Discover.run(
        { kind: "files" },
        anchor,
        settings,
        fs,
        [],
        noWorkspace(),
      );

      const second = Discover.run(
        { kind: "files" },
        first.anchor,
        settings,
        fs,
        [],
        noWorkspace(),
      );

      expect(first.anchor.projectRoot).toBe("/proj");
      expect(second.anchor).toBe(first.anchor);
    });
  });

  describe("the files that include an editor's file (#2938)", () => {
    const editor = { ...settings, input: "" };

    /** `main.cnx` includes `drive.cnx`, which includes `motor.cnx`. */
    function workspace(): MockFileSystem {
      return new MockFileSystem()
        .addFile(
          "/proj/src/main.cnx",
          '#pragma target teensy41\n#include "lib/drive.cnx"\n\nvoid main() { }\n',
        )
        .addFile(
          "/proj/src/lib/drive.cnx",
          '#include "motor.cnx"\n\nvoid drive() { }\n',
        )
        .addFile("/proj/src/lib/motor.cnx", "void spin() { }\n")
        .addFile("/proj/src/lib/unrelated.cnx", "void idle() { }\n")
        .addFile("/proj/src/notes.txt", '#include "lib/motor.cnx"\n');
    }

    function includedBy(
      files: MockFileSystem,
      input: Partial<Extract<TTranspileInput, { kind: "source" }>> = {},
      remembered: IWorkspaceMemory = noWorkspace(),
    ): string[] {
      fs = files;
      const anchor = RunAnchor.at(editor.input, null, editor, fs);
      const { graph, errors } = Discover.run(
        {
          kind: "source",
          source: "void spin() { }\n",
          sourcePath: "/proj/src/lib/motor.cnx",
          workspaceDir: "/proj",
          ...input,
        },
        anchor,
        editor,
        fs,
        [],
        remembered,
      );
      expect(errors).toEqual([]);
      return graph.includedBy.map((file) => file.path);
    }

    it("lists the cnx files that reach it, each after the files it includes", () => {
      expect(includedBy(workspace())).toEqual([
        "/proj/src/lib/drive.cnx",
        "/proj/src/main.cnx",
      ]);
    });

    it("carries each file's text", () => {
      fs = workspace();
      const anchor = RunAnchor.at(editor.input, null, editor, fs);
      const { graph } = Discover.run(
        {
          kind: "source",
          source: "void spin() { }\n",
          sourcePath: "/proj/src/lib/motor.cnx",
          workspaceDir: "/proj",
        },
        anchor,
        editor,
        fs,
        [],
        noWorkspace(),
      );

      expect(graph.includedBy.map((file) => file.source)).toEqual([
        fs.readFile("/proj/src/lib/drive.cnx"),
        fs.readFile("/proj/src/main.cnx"),
      ]);
    });

    it("lists none when the input names no workspace", () => {
      expect(includedBy(workspace(), { workspaceDir: undefined })).toEqual([]);
    });

    it("searches the workspace it is given, not the folders above it", () => {
      expect(
        includedBy(workspace(), { workspaceDir: "/proj/src/lib" }),
      ).toEqual(["/proj/src/lib/drive.cnx"]);
    });

    it("leaves out a file the text itself reaches", () => {
      expect(
        includedBy(workspace(), {
          source: '#include "drive.cnx"\n\nvoid spin() { }\n',
        }),
      ).toEqual(["/proj/src/main.cnx"]);
    });

    // `app.cnx` sorts ahead of `lib/drive.cnx`, and is as near to the text
    it("lists a file after one it includes, though both include the text", () => {
      const twoWays = new MockFileSystem()
        .addFile(
          "/proj/src/app.cnx",
          '#include "lib/motor.cnx"\n#include "lib/drive.cnx"\n\nvoid main() { }\n',
        )
        .addFile("/proj/src/lib/drive.cnx", '#include "motor.cnx"\n')
        .addFile("/proj/src/lib/motor.cnx", "void spin() { }\n");

      expect(includedBy(twoWays)).toEqual([
        "/proj/src/lib/drive.cnx",
        "/proj/src/app.cnx",
      ]);
    });

    it("lists two files that include it in one order, however their folder lists them", () => {
      const motor = "/proj/src/motor.cnx";
      const entries = (first: string, second: string) =>
        new MockFileSystem()
          .addFile(`/proj/src/${first}.cnx`, '#include "motor.cnx"\n')
          .addFile(`/proj/src/${second}.cnx`, '#include "motor.cnx"\n')
          .addFile(motor, "void spin() { }\n");

      const oneWay = includedBy(entries("bench", "main"), {
        sourcePath: motor,
      });
      const otherWay = includedBy(entries("main", "bench"), {
        sourcePath: motor,
      });

      expect(oneWay).toHaveLength(2);
      expect(otherWay).toEqual(oneWay);
    });

    it("lists two files that include each other, when one includes it", () => {
      const looped = new MockFileSystem()
        .addFile("/proj/src/a.cnx", '#include "b.cnx"\n#include "motor.cnx"\n')
        .addFile("/proj/src/b.cnx", '#include "a.cnx"\n')
        .addFile("/proj/src/motor.cnx", "void spin() { }\n");

      expect(
        includedBy(looped, { sourcePath: "/proj/src/motor.cnx" }).sort(),
      ).toEqual(["/proj/src/a.cnx", "/proj/src/b.cnx"]);
    });

    /** A workspace whose `drive.cnx` fails to open, with this system code */
    function withFailingOpen(code: string): MockFileSystem {
      class FailsToOpen extends MockFileSystem {
        override readFile(path: string): string {
          if (path === "/proj/src/lib/drive.cnx") {
            throw Object.assign(new Error(`${code}: open '${path}'`), { code });
          }
          return super.readFile(path);
        }
      }
      return new FailsToOpen()
        .addFile("/proj/src/lib/drive.cnx", '#include "motor.cnx"\n')
        .addFile("/proj/src/lib/motor.cnx", "void spin() { }\n")
        .addFile(
          "/proj/src/main.cnx",
          '#include "lib/motor.cnx"\n\nvoid main() { }\n',
        );
    }

    it("passes over a file it may not read", () => {
      expect(includedBy(withFailingOpen("EACCES"))).toEqual([
        "/proj/src/main.cnx",
      ]);
    });

    it("does not pass over a file whose read fails another way", () => {
      expect(() => includedBy(withFailingOpen("EMFILE"))).toThrow("EMFILE");
    });

    describe("a file whose text does not name the file", () => {
      /** The texts whose includes a search resolved */
      function textsResolved(search: () => void): string[] {
        const resolve = vi.spyOn(IncludeResolver.prototype, "resolveCnx");
        search();
        const texts = resolve.mock.calls.map(([text]) => text);
        resolve.mockRestore();
        return texts;
      }

      it("has none of its includes resolved", () => {
        const files = workspace();

        const resolved = textsResolved(() => includedBy(files));

        // The control: a file that names it is resolved
        expect(resolved).toContain(files.readFile("/proj/src/lib/drive.cnx"));
        expect(resolved).not.toContain(
          files.readFile("/proj/src/lib/unrelated.cnx"),
        );
      });

      it("is not listed for naming it where it includes nothing", () => {
        const files = workspace().addFile(
          "/proj/src/notes.cnx",
          "// spins what motor.cnx declares\n\nvoid note() { }\n",
        );

        expect(includedBy(files)).toEqual([
          "/proj/src/lib/drive.cnx",
          "/proj/src/main.cnx",
        ]);
      });

      // `app.cnx` names `motor.cnx` and does not include it, so the first
      // round resolves it and finds nothing; the second finds `drive.cnx`
      it("has its includes resolved once, though two rounds ask", () => {
        const app =
          '// drives what motor.cnx declares\n#include "lib/drive.cnx"\n\nvoid main() { }\n';
        const files = new MockFileSystem()
          .addFile("/proj/src/app.cnx", app)
          .addFile("/proj/src/lib/drive.cnx", '#include "motor.cnx"\n')
          .addFile("/proj/src/lib/motor.cnx", "void spin() { }\n");

        const resolved = textsResolved(() =>
          expect(includedBy(files)).toEqual([
            "/proj/src/lib/drive.cnx",
            "/proj/src/app.cnx",
          ]),
        );

        expect(resolved.filter((text) => text === app)).toHaveLength(1);
      });
    });

    describe("with what an earlier search read", () => {
      /** Long enough after every file's time that what was read is trusted */
      const NOW = 1_000_000;
      const MAIN = "/proj/src/main.cnx";

      /** `workspace()`, every file written long ago */
      function settled(): MockFileSystem {
        const files = workspace();
        for (const path of [
          MAIN,
          "/proj/src/lib/drive.cnx",
          "/proj/src/lib/motor.cnx",
          "/proj/src/lib/unrelated.cnx",
        ]) {
          files.setMtime(path, 1000);
        }
        return files;
      }

      /** The files a search read */
      function filesRead(files: MockFileSystem, search: () => void): string[] {
        const read = vi.spyOn(files, "readFile");
        search();
        const paths = read.mock.calls.map(([path]) => path);
        read.mockRestore();
        return paths;
      }

      beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(NOW);
      });

      afterEach(() => {
        vi.useRealTimers();
      });

      it("remembers the folders it listed", () => {
        const remembered = noWorkspace();

        includedBy(workspace(), {}, remembered);

        expect([...remembered.folders.keys()].sort()).toEqual([
          "/proj",
          "/proj/src",
          "/proj/src/lib",
        ]);
      });

      it("reads a file once while its times hold", () => {
        const files = settled();
        const remembered = noWorkspace();

        const first = filesRead(files, () => includedBy(files, {}, remembered));
        const second = filesRead(files, () =>
          expect(includedBy(files, {}, remembered)).toEqual([
            "/proj/src/lib/drive.cnx",
            MAIN,
          ]),
        );

        expect(first).toContain(MAIN);
        expect(second).not.toContain(MAIN);
      });

      it("reads a file again when its times changed, and only that one", () => {
        const files = settled();
        const remembered = noWorkspace();
        includedBy(files, {}, remembered);

        files.addFile(MAIN, "void main() { }\n", 5000);
        const read = filesRead(files, () =>
          expect(includedBy(files, {}, remembered)).toEqual([
            "/proj/src/lib/drive.cnx",
          ]),
        );

        expect(read).toContain(MAIN);
        expect(read).not.toContain("/proj/src/lib/unrelated.cnx");
      });

      it("reads again a file it read sooner than a timestamp step after the file changed", () => {
        const files = settled();
        files.setMtime(MAIN, NOW - 1);
        const remembered = noWorkspace();
        includedBy(files, {}, remembered);

        const read = filesRead(files, () => includedBy(files, {}, remembered));

        expect(read).toContain(MAIN);
        expect(read).not.toContain("/proj/src/lib/unrelated.cnx");
      });

      // The double models no change to a folder's times, so the folder's
      // remembered listing still names the file: it went after it was listed
      it("passes over a file that went, and forgets it", () => {
        const files = settled();
        const remembered = noWorkspace();
        includedBy(files, {}, remembered);

        files.unlink("/proj/src/lib/unrelated.cnx");
        includedBy(files, {}, remembered);

        expect([...remembered.files.keys()].sort()).toEqual([
          "/proj/src/lib/drive.cnx",
          "/proj/src/lib/motor.cnx",
          MAIN,
        ]);
      });
    });
  });
});
