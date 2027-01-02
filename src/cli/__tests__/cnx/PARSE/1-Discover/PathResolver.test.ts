/**
 * Unit tests for PathResolver
 */

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import PathResolver from "../../../../../cnx/PARSE/1-Discover/PathResolver";
import IDiscoveredFile from "../../../../../cnx/PARSE/1-Discover/types/IDiscoveredFile";
import EFileType from "../../../../../cnx/PARSE/1-Discover/types/EFileType";
import NodeFileSystem from "../../../../../cnx/PARSE/1-Discover/NodeFileSystem";
import MockFileSystem from "../../../MockFileSystem";
import type IProjectPlaces from "../../../../../cnx/types/IProjectPlaces";
import type IFileSystem from "../../../../../cnx/types/IFileSystem";

describe("PathResolver", () => {
  const testDir = join(process.cwd(), "test-path-resolver-tmp");
  const srcDir = join(testDir, "src");
  const outDir = join(testDir, "build");
  const headerDir = join(testDir, "include");

  beforeEach(() => {
    mkdirSync(srcDir, { recursive: true });
    mkdirSync(join(srcDir, "subdir"), { recursive: true });
    mkdirSync(outDir, { recursive: true });
    mkdirSync(headerDir, { recursive: true });
  });

  afterEach(() => {
    rmSync(testDir, { recursive: true, force: true });
  });

  /**
   * Create a mock discovered file
   */
  function createFile(path: string): IDiscoveredFile {
    return {
      path: resolve(path),
      type: EFileType.Cnx,
    };
  }

  describe("getRelativePathFromInputs", () => {
    it("returns relative path for file under input directory", () => {
      const resolver = new PathResolver(
        {
          inputs: [srcDir],
          outDir,
        },
        NodeFileSystem.instance,
      );

      const filePath = join(srcDir, "main.cnx");
      writeFileSync(filePath, "");

      expect(resolver.getRelativePathFromInputs(filePath)).toBe("main.cnx");
    });

    it("returns relative path preserving subdirectory structure", () => {
      const resolver = new PathResolver(
        {
          inputs: [srcDir],
          outDir,
        },
        NodeFileSystem.instance,
      );

      const filePath = join(srcDir, "subdir", "utils.cnx");
      writeFileSync(filePath, "");

      expect(resolver.getRelativePathFromInputs(filePath)).toBe(
        join("subdir", "utils.cnx"),
      );
    });

    it("returns null for file not under any input directory", () => {
      const resolver = new PathResolver(
        {
          inputs: [srcDir],
          outDir,
        },
        NodeFileSystem.instance,
      );

      const filePath = "/some/other/path/file.cnx";

      expect(resolver.getRelativePathFromInputs(filePath)).toBeNull();
    });

    it("skips file inputs (only directories establish structure)", () => {
      const singleFile = join(srcDir, "single.cnx");
      writeFileSync(singleFile, "");

      const resolver = new PathResolver(
        {
          inputs: [singleFile], // File, not directory
          outDir,
        },
        NodeFileSystem.instance,
      );

      // File inputs don't establish relative structure
      expect(resolver.getRelativePathFromInputs(singleFile)).toBeNull();
    });
  });

  describe("getOutputPath", () => {
    it("generates .c output path in outDir", () => {
      const resolver = new PathResolver(
        {
          inputs: [srcDir],
          outDir,
        },
        NodeFileSystem.instance,
      );

      const filePath = join(srcDir, "main.cnx");
      writeFileSync(filePath, "");
      const file = createFile(filePath);

      const result = resolver.getOutputPath(file, ".c");

      expect(result).toBe(join(outDir, "main.c"));
    });

    it("generates .cpp output path when cppMode is true", () => {
      const resolver = new PathResolver(
        {
          inputs: [srcDir],
          outDir,
        },
        NodeFileSystem.instance,
      );

      const filePath = join(srcDir, "main.cnx");
      writeFileSync(filePath, "");
      const file = createFile(filePath);

      const result = resolver.getOutputPath(file, ".cpp");

      expect(result).toBe(join(outDir, "main.cpp"));
    });

    it("preserves directory structure in output", () => {
      const resolver = new PathResolver(
        {
          inputs: [srcDir],
          outDir,
        },
        NodeFileSystem.instance,
      );

      const filePath = join(srcDir, "subdir", "utils.cnx");
      writeFileSync(filePath, "");
      const file = createFile(filePath);

      const result = resolver.getOutputPath(file, ".c");

      expect(result).toBe(join(outDir, "subdir", "utils.c"));
    });

    it("outputs next to source when file not under input", () => {
      const otherDir = join(testDir, "other");
      mkdirSync(otherDir, { recursive: true });

      const resolver = new PathResolver(
        {
          inputs: [srcDir],
          outDir,
        },
        NodeFileSystem.instance,
      );

      const filePath = join(otherDir, "external.cnx");
      writeFileSync(filePath, "");
      const file = createFile(filePath);

      const result = resolver.getOutputPath(file, ".c");

      expect(result).toBe(join(otherDir, "external.c"));
    });
  });

  describe("getHeaderOutputPath", () => {
    it("generates .h path in outDir when no headerOutDir", () => {
      const resolver = new PathResolver(
        {
          inputs: [srcDir],
          outDir,
        },
        NodeFileSystem.instance,
      );

      const filePath = join(srcDir, "main.cnx");
      writeFileSync(filePath, "");
      const file = createFile(filePath);

      const result = resolver.getHeaderOutputPath(file, ".h");

      expect(result).toBe(join(outDir, "main.h"));
    });

    it("generates .h path in headerOutDir when specified", () => {
      const resolver = new PathResolver(
        {
          inputs: [srcDir],
          outDir,
          headerOutDir: headerDir,
        },
        NodeFileSystem.instance,
      );

      const filePath = join(srcDir, "main.cnx");
      writeFileSync(filePath, "");
      const file = createFile(filePath);

      const result = resolver.getHeaderOutputPath(file, ".h");

      expect(result).toBe(join(headerDir, "main.h"));
    });

    it("preserves directory structure in header output", () => {
      const resolver = new PathResolver(
        {
          inputs: [srcDir],
          outDir,
          headerOutDir: headerDir,
        },
        NodeFileSystem.instance,
      );

      const filePath = join(srcDir, "subdir", "utils.cnx");
      writeFileSync(filePath, "");
      const file = createFile(filePath);

      const result = resolver.getHeaderOutputPath(file, ".h");

      expect(result).toBe(join(headerDir, "subdir", "utils.h"));
    });

    it("outputs header next to source when no headerOutDir and file not under input", () => {
      const otherDir = join(testDir, "other");
      mkdirSync(otherDir, { recursive: true });

      const resolver = new PathResolver(
        {
          inputs: [srcDir],
          outDir,
          // No headerOutDir specified
        },
        NodeFileSystem.instance,
      );

      const filePath = join(otherDir, "external.cnx");
      writeFileSync(filePath, "");
      const file = createFile(filePath);

      const result = resolver.getHeaderOutputPath(file, ".h");

      expect(result).toBe(join(otherDir, "external.h"));
    });

    /**
     * Issue #1548 review: this assertion used to be `toContain("standalone.h")`,
     * which holds under the CWD-relative branch AND the basename branch alike --
     * so it could not detect which one ran, and its comment claimed basename
     * while the code took the CWD-relative path. Asserting the whole path makes
     * it a test of the decision rather than of the filename.
     *
     * With no projectRoot the CWD is the base, which is the layout issue #1467
     * pins: no project root means no config file, so headerOutDir can only have
     * come from `--header-out`, and a flag is relative to the shell.
     */
    it("keeps structure relative to the CWD when no projectRoot is given", () => {
      // In the temporary directory, which no project holds: a file below a
      // project marker is that project's, and is placed by it (#2151)
      const shell = mkdtempSync(join(tmpdir(), "path-resolver-shell-"));
      mkdirSync(join(shell, "app"));
      mkdirSync(join(shell, "shared"));
      const filePath = join(shell, "shared", "standalone.cnx");
      writeFileSync(filePath, "");
      vi.spyOn(process, "cwd").mockReturnValue(shell);

      const resolver = new PathResolver(
        {
          inputs: [join(shell, "app")],
          outDir: join(shell, "build"),
          headerOutDir: join(shell, "include"),
        },
        NodeFileSystem.instance,
      );
      const result = resolver.getHeaderOutputPath(createFile(filePath), ".h");
      vi.restoreAllMocks();
      rmSync(shell, { recursive: true, force: true });

      expect(result).toBe(join(shell, "include", "shared", "standalone.h"));
    });

    /**
     * Issue #1547 / #1548 review: anchoring headerOut itself fixed the header
     * ROOT, but the path built inside that root was still derived from
     * `process.cwd()` for any file not under the entry's directory -- i.e. any
     * `#include` reaching sideways or upward. The destination, and the
     * `#include` emitted into the generated .c, therefore still slid with the
     * shell. These pin the subpath to the project root instead.
     */
    describe("projectRoot anchoring (issue #1547)", () => {
      it("derives the header subpath from projectRoot, not the cwd", () => {
        const libDir = join(testDir, "lib");
        mkdirSync(libDir, { recursive: true });
        const filePath = join(libDir, "util.cnx");
        writeFileSync(filePath, "");

        const resolver = new PathResolver(
          {
            inputs: [srcDir],
            outDir,
            headerOutDir: headerDir,
            projectRoot: testDir,
          },
          NodeFileSystem.instance,
        );

        const result = resolver.getHeaderOutputPath(createFile(filePath), ".h");

        expect(result).toBe(join(headerDir, "lib", "util.h"));
      });

      it("derives the same header path regardless of the cwd the run starts in", () => {
        const libDir = join(testDir, "lib");
        mkdirSync(libDir, { recursive: true });
        const filePath = join(libDir, "util.cnx");
        writeFileSync(filePath, "");

        const build = () =>
          new PathResolver(
            {
              inputs: [srcDir],
              outDir,
              headerOutDir: headerDir,
              projectRoot: testDir,
            },
            NodeFileSystem.instance,
          ).getHeaderOutputPath(createFile(filePath), ".h");

        const originalCwd = process.cwd();
        try {
          process.chdir(testDir);
          const fromRoot = build();
          process.chdir(srcDir);
          const fromSrcDir = build();
          process.chdir(libDir);
          const fromLibDir = build();

          expect(fromSrcDir).toBe(fromRoot);
          expect(fromLibDir).toBe(fromRoot);
          expect(fromRoot).toBe(join(headerDir, "lib", "util.h"));
        } finally {
          process.chdir(originalCwd);
        }
      });

      it("emits a CWD-independent include path for a file outside the entry directory", () => {
        const libDir = join(testDir, "lib");
        mkdirSync(libDir, { recursive: true });
        const filePath = join(libDir, "util.cnx");
        writeFileSync(filePath, "");

        const build = () =>
          new PathResolver(
            {
              inputs: [srcDir],
              outDir,
              headerOutDir: headerDir,
              projectRoot: testDir,
            },
            NodeFileSystem.instance,
          ).getHeaderIncludePath(filePath, ".h");

        const originalCwd = process.cwd();
        try {
          process.chdir(testDir);
          const fromRoot = build();
          process.chdir(srcDir);
          const fromSrcDir = build();

          expect(fromRoot).toBe("lib/util.h");
          expect(fromSrcDir).toBe(fromRoot);
        } finally {
          process.chdir(originalCwd);
        }
      });

      it("falls back to the basename for a file outside the project root", () => {
        // #2151: in the temporary directory, which no project holds. A file
        // of another project is placed by that project.
        const outsideDir = mkdtempSync(
          join(tmpdir(), "path-resolver-outside-"),
        );
        const filePath = join(outsideDir, "stray.cnx");
        writeFileSync(filePath, "");

        const resolver = new PathResolver(
          {
            inputs: [srcDir],
            outDir,
            headerOutDir: headerDir,
            projectRoot: testDir,
          },
          NodeFileSystem.instance,
        );

        const result = resolver.getHeaderOutputPath(createFile(filePath), ".h");

        expect(result).toBe(join(headerDir, "stray.h"));

        rmSync(outsideDir, { recursive: true, force: true });
      });
    });

    // Issue #933: Test C++ mode header extension
    it("generates .hpp path in C++ mode", () => {
      const resolver = new PathResolver(
        {
          inputs: [srcDir],
          outDir,
        },
        NodeFileSystem.instance,
      );

      const filePath = join(srcDir, "main.cnx");
      writeFileSync(filePath, "");
      const file = createFile(filePath);

      const result = resolver.getHeaderOutputPath(file, ".hpp");

      expect(result).toBe(join(outDir, "main.hpp"));
    });

    it("generates .hpp path in headerOutDir in C++ mode", () => {
      const resolver = new PathResolver(
        {
          inputs: [srcDir],
          outDir,
          headerOutDir: headerDir,
        },
        NodeFileSystem.instance,
      );

      const filePath = join(srcDir, "main.cnx");
      writeFileSync(filePath, "");
      const file = createFile(filePath);

      const result = resolver.getHeaderOutputPath(file, ".hpp");

      expect(result).toBe(join(headerDir, "main.hpp"));
    });
  });

  describe("naming decides nothing on disk (#1653, #1451 box 1)", () => {
    it("computes output and header paths without creating a directory", () => {
      const fs = new MockFileSystem()
        .addDirectory("/proj/src")
        .addFile("/proj/src/sub/main.cnx", "");
      const resolver = new PathResolver(
        {
          inputs: ["/proj/src"],
          outDir: "/proj/out",
          headerOutDir: "/proj/inc",
        },
        fs,
      );
      const file = createFile("/proj/src/sub/main.cnx");

      expect(resolver.getOutputPath(file, ".c")).toBe("/proj/out/sub/main.c");
      expect(resolver.getHeaderOutputPath(file, ".h")).toBe(
        "/proj/inc/sub/main.h",
      );
      // 3.1 Write creates a directory when it writes into it; naming never does.
      expect(fs.getMkdirLog()).toEqual([]);
    });
  });
  // #2861: who named the directory an output is in decides the tree 3.1
  // follows no symbolic link out of
  describe("sourceTree and headerTree", () => {
    const fs = new MockFileSystem().addDirectory("/proj/src");
    const resolverOf = (
      config: Partial<ConstructorParameters<typeof PathResolver>[0]>,
    ): PathResolver =>
      new PathResolver(
        { inputs: ["/proj/src"], outDir: "/proj/src", ...config },
        fs,
      );
    const SOURCE = "/proj/src/main.cnx";

    it.each([
      {
        name: "beside its source: that directory",
        config: { projectRoot: "/proj" },
        output: "/proj/src/main.c",
        tree: "/proj/src",
      },
      {
        name: "in a directory the project named, inside it: the project",
        config: { projectRoot: "/proj", outDir: "/proj/build" },
        output: "/proj/build/main.c",
        tree: "/proj",
      },
      {
        name: "with no project root: the entry's directory is the project",
        config: { outDir: "/proj/src/build" },
        output: "/proj/src/build/main.c",
        tree: "/proj/src",
      },
      {
        name: "in a directory the project named, outside it: that directory",
        config: { projectRoot: "/proj", outDir: "/elsewhere/build" },
        output: "/elsewhere/build/main.c",
        tree: "/elsewhere/build",
      },
      {
        name: "in a directory the user named: that directory",
        config: {
          projectRoot: "/proj",
          outDir: "/proj/build",
          outDirNamedByUser: true,
        },
        output: "/proj/build/sub/main.c",
        tree: "/proj/build",
      },
    ])("a source $name", ({ config, output, tree }) => {
      expect(resolverOf(config).sourceTree(SOURCE, output)).toBe(tree);
    });

    it.each([
      {
        name: "with no header directory: as a source in the output directory",
        config: {
          projectRoot: "/proj",
          outDir: "/proj/build",
          outDirNamedByUser: true,
        },
        output: "/proj/build/main.h",
        tree: "/proj/build",
      },
      {
        name: "in a header directory the project named: the project",
        config: {
          projectRoot: "/proj",
          outDirNamedByUser: true,
          headerOutDir: "/proj/include",
        },
        output: "/proj/include/main.h",
        tree: "/proj",
      },
      {
        name: "in a header directory the user named: that directory",
        config: {
          projectRoot: "/proj",
          headerOutDir: "/proj/include",
          headerOutDirNamedByUser: true,
        },
        output: "/proj/include/main.h",
        tree: "/proj/include",
      },
    ])("a header $name", ({ config, output, tree }) => {
      expect(resolverOf(config).headerTree(SOURCE, output)).toBe(tree);
    });
  });

  /**
   * #2151: a cnx file outside the entry's directory and the run's project is
   * another project's when a project marker is above it. The run generates
   * it, and that project's own run, started where this run enters the
   * project, says where.
   */
  describe("a file of another project (#2151)", () => {
    const MAIN = "/app/src/main.cnx";
    const LIB = "/lib/src/Lib.cnx";
    const PART = "/lib/src/sub/Part.cnx";
    const LOOSE = "/loose/Thing.cnx";
    const file = (path: string): IDiscoveredFile => ({
      path,
      type: EFileType.Cnx,
    });

    function disk(): MockFileSystem {
      return new MockFileSystem()
        .addFile("/app/cnx.config.json", "{}")
        .addFile(MAIN, "")
        .addFile("/app/shared/part.cnx", "")
        .addFile("/appendix/part.cnx", "")
        .addFile("/lib/cnx.config.json", "{}")
        .addFile(LIB, "")
        .addFile(PART, "")
        .addFile("/lib/a/X.cnx", "")
        .addFile("/lib/b/Y.cnx", "")
        .addFile(LOOSE, "");
    }

    /** What the library's config names; sources beside the entry by default */
    type TNamed = { outDir?: string; headerOutDir?: string };
    const placesOf =
      (named: TNamed) =>
      (entry: string): IProjectPlaces => ({
        outDir: named.outDir ?? entry.slice(0, entry.lastIndexOf("/")),
        headerOutDir: named.headerOutDir,
      });

    /** The consumer in `/app`, which names `build/` and `include/` for itself */
    function consumer(
      named: TNamed | undefined,
      fs: MockFileSystem = disk(),
    ): PathResolver {
      return new PathResolver(
        {
          inputs: ["/app/src"],
          outDir: "/app/build",
          headerOutDir: "/app/include",
          projectRoot: "/app",
          projectPlaces: named === undefined ? undefined : placesOf(named),
        },
        fs,
      );
    }

    /** The consumer, told that `main.cnx` includes these and `Lib.cnx` includes `Part.cnx` */
    function entered(
      named: TNamed | undefined,
      included: readonly string[] = [LIB],
    ): PathResolver {
      const resolver = consumer(named);
      resolver.enter(
        new Map([
          [MAIN, included],
          [LIB, [PART]],
        ]),
      );
      return resolver;
    }

    it.each([
      { name: "in the entry's directory", path: MAIN, is: true },
      { name: "in the project", path: "/app/shared/part.cnx", is: true },
      { name: "in another project", path: LIB, is: false },
      { name: "in no project", path: LOOSE, is: false },
      // `/appendix` starts with the letters of `/app` and is not inside it
      { name: "beside the project", path: "/appendix/part.cnx", is: false },
    ])("a file $name is the run's own: $is", ({ path, is }) => {
      expect(consumer({}).owns(path)).toBe(is);
    });

    // The shell's directory is no part of the answer: from a directory above
    // a file, a run made it its own and replaced what was beside it (#1547's
    // defect, review of #2948)
    it.each([
      { name: "with no project root", projectRoot: undefined },
      { name: "beside a project root", projectRoot: "/app" },
    ])(
      "a file under the shell's directory, outside the entry's, is not the run's own $name",
      ({ projectRoot }) => {
        const resolver = new PathResolver(
          { inputs: ["/app/src"], outDir: "/app/build", projectRoot },
          disk(),
        );

        expect(resolver.owns(join(process.cwd(), "elsewhere/Thing.cnx"))).toBe(
          false,
        );
      },
    );

    it.each([
      { name: "in the entry's directory", path: MAIN, is: true },
      {
        name: "in the directory above it",
        path: "/app/shared/part.cnx",
        is: false,
      },
    ])(
      "with no project root, a file $name is the run's own: $is",
      ({ path, is }) => {
        const resolver = new PathResolver(
          { inputs: ["/app/src"], outDir: "/app/build" },
          disk(),
        );

        expect(resolver.owns(path)).toBe(is);
      },
    );

    it("goes by where a file really is, in both directions", () => {
      const fs = disk()
        .addSymlink("/app/vendor/Lib.cnx", LIB)
        .addSymlink("/elsewhere/part.cnx", "/app/shared/part.cnx");
      const resolver = consumer({ headerOutDir: "/lib/inc" }, fs);

      expect(resolver.owns("/app/vendor/Lib.cnx")).toBe(false);
      expect(resolver.owns("/elsewhere/part.cnx")).toBe(true);
      // Placed from where it is, by the project that is there
      expect(resolver.getOutputPath(file("/app/vendor/Lib.cnx"), ".c")).toBe(
        "/lib/src/Lib.c",
      );
      expect(
        resolver.getHeaderOutputPath(file("/app/vendor/Lib.cnx"), ".h"),
      ).toBe("/lib/inc/Lib.h");
      expect(resolver.pathInOwnProject("/app/vendor/Lib.cnx")).toBe(
        "src/Lib.cnx",
      );
    });

    it.each([
      {
        name: "a directory for each",
        named: { outDir: "/lib/build", headerOutDir: "/lib/inc" },
        lib: ["/lib/build/Lib.c", "/lib/inc/Lib.h"],
        part: ["/lib/build/sub/Part.c", "/lib/inc/sub/Part.h"],
        trees: ["/lib", "/lib"],
        include: "sub/Part.h",
      },
      {
        name: "one directory, which holds the headers too",
        named: { outDir: "/lib/build" },
        lib: ["/lib/build/Lib.c", "/lib/build/Lib.h"],
        part: ["/lib/build/sub/Part.c", "/lib/build/sub/Part.h"],
        trees: ["/lib", "/lib"],
        include: "sub/Part.h",
      },
      {
        name: "a header directory alone",
        named: { headerOutDir: "/lib/inc" },
        lib: ["/lib/src/Lib.c", "/lib/inc/Lib.h"],
        part: ["/lib/src/sub/Part.c", "/lib/inc/sub/Part.h"],
        trees: ["/lib/src", "/lib"],
        include: "sub/Part.h",
      },
      {
        name: "no directory",
        named: {},
        lib: ["/lib/src/Lib.c", "/lib/src/Lib.h"],
        part: ["/lib/src/sub/Part.c", "/lib/src/sub/Part.h"],
        trees: ["/lib/src", "/lib/src"],
        include: "sub/Part.h",
      },
      {
        name: "nothing, no project's config being read",
        named: undefined,
        lib: ["/lib/src/Lib.c", "/lib/src/Lib.h"],
        part: ["/lib/src/sub/Part.c", "/lib/src/sub/Part.h"],
        trees: ["/lib/src", "/lib/src"],
        include: "sub/Part.h",
      },
    ])(
      "is placed by its project's run, which names $name",
      ({ named, lib, part, trees, include }) => {
        const resolver = entered(named);

        expect([
          resolver.getOutputPath(file(LIB), ".c"),
          resolver.getHeaderOutputPath(file(LIB), ".h"),
        ]).toEqual(lib);
        expect([
          resolver.getOutputPath(file(PART), ".c"),
          resolver.getHeaderOutputPath(file(PART), ".h"),
        ]).toEqual(part);
        expect([
          resolver.sourceTree(LIB, lib[0]),
          resolver.headerTree(LIB, lib[1]),
        ]).toEqual(trees);
        // Named from the library's header root, not the consumer's
        expect(resolver.getHeaderIncludePath(PART, ".h")).toBe(include);
      },
    );

    it("control: the run's own file is placed by the run", () => {
      const resolver = entered({ outDir: "/lib/build" });

      expect(resolver.getOutputPath(file(MAIN), ".c")).toBe(
        "/app/build/main.c",
      );
      expect(
        resolver.getHeaderOutputPath(file("/app/shared/part.cnx"), ".h"),
      ).toBe("/app/include/shared/part.h");
      expect(resolver.pathInOwnProject(MAIN)).toBeNull();
    });

    describe("where the run enters a project", () => {
      const named = { headerOutDir: "/lib/inc" };
      const headerOf = (resolver: PathResolver, path: string): string =>
        resolver.getHeaderOutputPath(file(path), ".h");

      it("is the file it includes from outside, not one that file includes", () => {
        expect(headerOf(entered(named), PART)).toBe("/lib/inc/sub/Part.h");
      });

      it("is the deeper file when the run includes that one alone", () => {
        const resolver = consumer(named);
        resolver.enter(new Map([[MAIN, [PART]]]));

        expect(headerOf(resolver, PART)).toBe("/lib/inc/Part.h");
      });

      it("is not a file that only the project's own files include", () => {
        const resolver = consumer(named);
        resolver.enter(
          new Map([
            [MAIN, [PART]],
            [PART, [LIB]],
          ]),
        );

        expect(headerOf(resolver, PART)).toBe("/lib/inc/Part.h");
      });

      it.each([
        { name: "first", included: [LIB, PART] },
        { name: "last", included: [PART, LIB] },
      ])("is the topmost file it includes, included $name", ({ included }) => {
        const resolver = entered(named, included);

        expect(headerOf(resolver, PART)).toBe("/lib/inc/sub/Part.h");
        expect(headerOf(resolver, LIB)).toBe("/lib/inc/Lib.h");
      });

      it.each([
        { name: "first", included: ["/lib/a/X.cnx", "/lib/b/Y.cnx"] },
        { name: "last", included: ["/lib/b/Y.cnx", "/lib/a/X.cnx"] },
      ])(
        "is the first by path of two as near the root, included $name",
        ({ included }) => {
          const resolver = consumer(named);
          resolver.enter(new Map([[MAIN, included]]));

          expect(headerOf(resolver, "/lib/a/X.cnx")).toBe("/lib/inc/X.h");
          // Outside the entry's directory: by its path in the project (#1547)
          expect(headerOf(resolver, "/lib/b/Y.cnx")).toBe("/lib/inc/b/Y.h");
        },
      );

      it("is the file itself when no include graph named the project", () => {
        expect(headerOf(consumer(named), PART)).toBe("/lib/inc/Part.h");
      });

      it("is found again for the next run", () => {
        const resolver = consumer(named);
        resolver.enter(new Map([[MAIN, [PART]]]));
        expect(headerOf(resolver, PART)).toBe("/lib/inc/Part.h");

        resolver.enter(new Map([[MAIN, [LIB]]]));

        expect(headerOf(resolver, PART)).toBe("/lib/inc/sub/Part.h");
      });

      it("asks the project's places once, with that file", () => {
        const places = vi.fn(placesOf(named));
        const resolver = new PathResolver(
          {
            inputs: ["/app/src"],
            outDir: "/app/build",
            projectRoot: "/app",
            projectPlaces: places,
          },
          disk(),
        );
        resolver.enter(
          new Map([
            [MAIN, [LIB]],
            [LIB, [PART]],
          ]),
        );

        resolver.getOutputPath(file(MAIN), ".c");
        resolver.getOutputPath(file(LOOSE), ".c");
        expect(places).not.toHaveBeenCalled();

        resolver.getOutputPath(file(LIB), ".c");
        headerOf(resolver, LIB);
        headerOf(resolver, PART);
        expect(places.mock.calls).toEqual([[LIB]]);
      });
    });

    describe("the next run of the same resolver", () => {
      const headerOf = (resolver: PathResolver, path: string): string =>
        resolver.getHeaderOutputPath(file(path), ".h");

      it("asks a project's places again", () => {
        let headerOutDir = "/lib/inc";
        const resolver = new PathResolver(
          {
            inputs: ["/app/src"],
            outDir: "/app/build",
            projectRoot: "/app",
            projectPlaces: () => ({ outDir: "/lib/src", headerOutDir }),
          },
          disk(),
        );
        resolver.enter(new Map([[MAIN, [LIB]]]));
        expect(headerOf(resolver, LIB)).toBe("/lib/inc/Lib.h");

        headerOutDir = "/lib/include";
        resolver.enter(new Map([[MAIN, [LIB]]]));

        expect(headerOf(resolver, LIB)).toBe("/lib/include/Lib.h");
      });

      it("finds a project marker that was added", () => {
        const fs = disk();
        const resolver = consumer({ headerOutDir: "/loose/inc" }, fs);
        resolver.enter(new Map([[MAIN, [LOOSE]]]));
        expect(headerOf(resolver, LOOSE)).toBe("/app/include/Thing.h");

        fs.addFile("/loose/cnx.config.json", "{}");
        resolver.enter(new Map([[MAIN, [LOOSE]]]));

        expect(headerOf(resolver, LOOSE)).toBe("/loose/inc/Thing.h");
      });

      it("finds where a link leads now", () => {
        const fs = disk().addSymlink("/app/vendor/Lib.cnx", LIB);
        const resolver = consumer({}, fs);
        resolver.enter(new Map());
        expect(resolver.owns("/app/vendor/Lib.cnx")).toBe(false);

        fs.addSymlink("/app/vendor/Lib.cnx", "/app/shared/part.cnx");
        resolver.enter(new Map());

        expect(resolver.owns("/app/vendor/Lib.cnx")).toBe(true);
      });

      it("finds where the entry's directory is now", () => {
        const fs = disk().addSymlink("/work", "/app/src");
        const resolver = new PathResolver(
          { inputs: ["/work"], outDir: "/out", projectRoot: "/nowhere" },
          fs,
        );
        resolver.enter(new Map());
        expect(resolver.owns(MAIN)).toBe(true);

        fs.addSymlink("/work", "/lib/src");
        resolver.enter(new Map());

        // Not asked before, so only the run's own trees decide it
        expect(resolver.owns(LIB)).toBe(true);
      });
    });

    // The port's `realpath` is optional: without it a path is where the file is
    it("goes by the path over a filesystem that follows no links", () => {
      const plain: IFileSystem = Object.assign(Object.create(disk()), {
        realpath: undefined,
      });
      const resolver = new PathResolver(
        { inputs: ["/app/src"], outDir: "/app/build", projectRoot: "/app" },
        plain,
      );

      expect(resolver.owns(MAIN)).toBe(true);
      expect(resolver.owns(LIB)).toBe(false);
    });

    describe("a file in no project", () => {
      it("is placed by the run: its header in the run's header directory", () => {
        const resolver = entered({ headerOutDir: "/lib/inc" }, [LIB, LOOSE]);

        expect(resolver.getOutputPath(file(LOOSE), ".c")).toBe(
          "/loose/Thing.c",
        );
        expect(resolver.getHeaderOutputPath(file(LOOSE), ".h")).toBe(
          "/app/include/Thing.h",
        );
        expect(resolver.getHeaderIncludePath(LOOSE, ".h")).toBe("Thing.h");
        expect(resolver.sourceTree(LOOSE, "/loose/Thing.c")).toBe("/loose");
        expect(resolver.pathInOwnProject(LOOSE)).toBeNull();
      });

      it("is placed beside its source when the run names no header directory", () => {
        const resolver = new PathResolver(
          { inputs: ["/app/src"], outDir: "/app/build", projectRoot: "/app" },
          disk(),
        );

        expect(resolver.getHeaderOutputPath(file(LOOSE), ".h")).toBe(
          "/loose/Thing.h",
        );
      });

      it("is placed from where it really is, reached through a link", () => {
        const link = "/app/vendor/Alias.cnx";
        const resolver = new PathResolver(
          { inputs: ["/app/src"], outDir: "/app/build", projectRoot: "/app" },
          disk().addSymlink(link, LOOSE),
        );

        expect(resolver.getOutputPath(file(link), ".c")).toBe("/loose/Thing.c");
        expect(resolver.getHeaderOutputPath(file(link), ".h")).toBe(
          "/loose/Thing.h",
        );
      });
    });

    it.each([
      {
        name: "another project's",
        path: LIB,
        output: "/lib/inc/Lib.h",
        is: true,
      },
      // Its own config places it, wherever that is
      {
        name: "another project's, in the run's own project",
        path: LIB,
        output: "/app/include/Lib.h",
        is: true,
      },
      {
        name: "no project's, beside it",
        path: LOOSE,
        output: "/loose/Thing.c",
        is: true,
      },
      {
        name: "no project's, in the run's header directory",
        path: LOOSE,
        output: "/app/include/Thing.h",
        is: false,
      },
      {
        name: "the run's own",
        path: MAIN,
        output: "/app/build/main.c",
        is: false,
      },
      {
        name: "the run's own, beside it",
        path: "/app/shared/part.cnx",
        output: "/app/shared/part.c",
        is: false,
      },
    ])(
      "an output of a file that is $name is written elsewhere: $is",
      ({ path, output, is }) => {
        expect(
          entered({ headerOutDir: "/lib/inc" }).writesElsewhere(path, output),
        ).toBe(is);
      },
    );

    it("an output beside a link outside the project, to the run's own file, is written elsewhere", () => {
      const link = "/elsewhere/part.cnx";
      const resolver = consumer(
        {},
        disk().addSymlink(link, "/app/shared/part.cnx"),
      );
      const source = resolver.getOutputPath(file(link), ".c");

      expect(resolver.owns(link)).toBe(true);
      expect(source).toBe("/elsewhere/part.c");
      expect(resolver.writesElsewhere(link, source)).toBe(true);
      // No other project's config placed it
      expect(resolver.placedInOwnProject(link, source)).toBe(true);
    });

    it("an output beside the run's own file is not, in an entry's directory that is a link", () => {
      const resolver = new PathResolver(
        { inputs: ["/work"], outDir: "/work", projectRoot: "/app" },
        disk()
          .addSymlink("/work", "/app/src")
          .addSymlink("/work/main.cnx", MAIN),
      );

      expect(resolver.writesElsewhere("/work/main.cnx", "/work/main.c")).toBe(
        false,
      );
    });

    it.each([
      { name: "a config names", typed: {}, is: true },
      {
        name: "the command line names for sources",
        typed: { outDirNamedByUser: true },
        is: false,
      },
      {
        name: "the command line names for headers",
        typed: { headerOutDirNamedByUser: true },
        is: false,
      },
    ])(
      "an output in a directory outside the project that $name is written elsewhere: $is",
      ({ typed, is }) => {
        const resolver = new PathResolver(
          {
            inputs: ["/app/src"],
            outDir: "/out/c",
            headerOutDir: "/out/h",
            projectRoot: "/app",
            ...typed,
          },
          disk(),
        );
        const source = resolver.getOutputPath(file(MAIN), ".c");
        const header = resolver.getHeaderOutputPath(file(MAIN), ".h");

        expect([source, header]).toEqual(["/out/c/main.c", "/out/h/main.h"]);
        // Each flag is of its own directory
        expect([
          resolver.writesElsewhere(MAIN, source),
          resolver.writesElsewhere(MAIN, header),
        ]).toEqual([
          typed.outDirNamedByUser === true ? is : true,
          typed.headerOutDirNamedByUser === true ? is : true,
        ]);
      },
    );

    it("an output below a directory the command line names is not written elsewhere", () => {
      const resolver = new PathResolver(
        {
          inputs: ["/app/src"],
          outDir: "/out",
          outDirNamedByUser: true,
          projectRoot: "/app",
        },
        disk(),
      );

      expect(resolver.writesElsewhere(MAIN, "/out/deep/part.c")).toBe(false);
      // Not a directory that only starts with its name
      expect(resolver.writesElsewhere(MAIN, "/outer/part.c")).toBe(true);
    });

    it("an output of a file in no project is placed in its own project, whatever is asked", () => {
      expect(consumer({}).placedInOwnProject(LOOSE, "/anywhere/Thing.c")).toBe(
        true,
      );
    });

    it.each([
      {
        name: "inside that project",
        headerOutDir: "/lib/inc",
        plant: (fs: MockFileSystem) => fs.addDirectory("/lib/inc"),
        inside: true,
      },
      {
        name: "outside it by its path",
        headerOutDir: "/elsewhere",
        plant: (fs: MockFileSystem) => fs.addDirectory("/elsewhere"),
        inside: false,
      },
      {
        name: "outside it through a link",
        headerOutDir: "/lib/inc",
        plant: (fs: MockFileSystem) =>
          fs.addDirectory("/elsewhere").addSymlink("/lib/inc", "/elsewhere"),
        inside: false,
      },
      // `/library` starts with the letters of `/lib` and is not inside it
      {
        name: "beside it",
        headerOutDir: "/library",
        plant: (fs: MockFileSystem) => fs.addDirectory("/library"),
        inside: false,
      },
    ])(
      "a place its config names $name is in its own project: $inside",
      ({ headerOutDir, plant, inside }) => {
        const resolver = consumer({ headerOutDir }, plant(disk()));
        const header = resolver.getHeaderOutputPath(file(LIB), ".h");

        expect(resolver.placedInOwnProject(LIB, header)).toBe(inside);
      },
    );
  });

  // #2861: a directory whose name starts with two dots is inside its parent
  it("keeps the structure of a directory named with two leading dots", () => {
    const fs = new MockFileSystem().addDirectory("/proj/src");
    const resolver = new PathResolver(
      { inputs: ["/proj/src"], outDir: "/out" },
      fs,
    );

    expect(resolver.getRelativePathFromInputs("/proj/src/..gen/a.cnx")).toBe(
      "..gen/a.cnx",
    );
    expect(resolver.getHeaderIncludePath("/proj/src/..gen/a.cnx", ".h")).toBe(
      "..gen/a.h",
    );
  });
});
