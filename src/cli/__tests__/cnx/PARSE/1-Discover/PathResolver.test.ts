/**
 * Unit tests for PathResolver
 */

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import PathResolver from "../../../../../cnx/PARSE/1-Discover/PathResolver";
import IDiscoveredFile from "../../../../../cnx/PARSE/1-Discover/types/IDiscoveredFile";
import EFileType from "../../../../../cnx/PARSE/1-Discover/types/EFileType";
import NodeFileSystem from "../../../../../cnx/PARSE/1-Discover/NodeFileSystem";
import MockFileSystem from "../../../MockFileSystem";
import type IProjectPlaces from "../../../../../cnx/types/IProjectPlaces";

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
     * #2151: with no projectRoot the run's own tree is the entry's directory
     * alone, so this file is no part of the run's project and the run's header
     * directory does not move its header. Where the shell is does not count:
     * this file is under the CWD.
     */
    it("leaves a file outside the entry's directory beside its source when no projectRoot is given", () => {
      const resolver = new PathResolver(
        {
          inputs: [srcDir],
          outDir,
          headerOutDir: headerDir,
        },
        NodeFileSystem.instance,
      );

      const filePath = join(testDir, "standalone.cnx");
      writeFileSync(filePath, "");
      const file = createFile(filePath);

      const result = resolver.getHeaderOutputPath(file, ".h");

      expect(result).toBe(join(testDir, "standalone.h"));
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

      // #2151: the run's header directory is for the run's own project
      it("leaves a file outside the project root beside its source", () => {
        const outsideDir = join(testDir, "..", "path-resolver-outside-tmp");
        mkdirSync(outsideDir, { recursive: true });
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

        expect(result).toBe(join(outsideDir, "stray.h"));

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
   * #2151: a cnx file outside the entry's directory and the project root is
   * another project's. The run generates it, and that project places it.
   */
  describe("a file of another project (#2151)", () => {
    const LIB = "/lib/src/Lib.cnx";
    const file = (path: string): IDiscoveredFile => ({
      path,
      type: EFileType.Cnx,
    });

    function disk(): MockFileSystem {
      return new MockFileSystem()
        .addFile("/app/src/main.cnx", "")
        .addFile("/app/shared/part.cnx", "")
        .addFile("/appendix/part.cnx", "")
        .addFile(LIB, "");
    }

    /** The consumer in `/app`, which names `build/` and `include/` for itself */
    function consumer(
      places: IProjectPlaces | undefined,
      fs: MockFileSystem = disk(),
    ): PathResolver {
      return new PathResolver(
        {
          inputs: ["/app/src"],
          outDir: "/app/build",
          headerOutDir: "/app/include",
          projectRoot: "/app",
          projectPlaces: places === undefined ? undefined : () => places,
        },
        fs,
      );
    }

    it.each([
      { name: "in the entry's directory", path: "/app/src/main.cnx", is: true },
      { name: "in the project", path: "/app/shared/part.cnx", is: true },
      { name: "in another directory", path: LIB, is: false },
      // `/appendix` starts with the letters of `/app` and is not inside it
      {
        name: "beside the project",
        path: "/appendix/part.cnx",
        is: false,
      },
    ])("a file $name is the run's own: $is", ({ path, is }) => {
      expect(consumer({ root: "/lib" }).owns(path)).toBe(is);
    });

    it("goes by where a file really is, in both directions", () => {
      const fs = disk()
        .addSymlink("/app/vendor/Lib.cnx", LIB)
        .addSymlink("/elsewhere/part.cnx", "/app/shared/part.cnx");
      const resolver = consumer({ root: "/lib" }, fs);

      expect(resolver.owns("/app/vendor/Lib.cnx")).toBe(false);
      expect(resolver.owns("/elsewhere/part.cnx")).toBe(true);
      // Placed from where it is, beside the real source
      expect(resolver.getOutputPath(file("/app/vendor/Lib.cnx"), ".c")).toBe(
        "/lib/src/Lib.c",
      );
      expect(resolver.pathInOwnProject("/app/vendor/Lib.cnx")).toBe(
        "src/Lib.cnx",
      );
    });

    it.each([
      {
        name: "a directory for each",
        places: {
          root: "/lib",
          outDir: "/lib/build",
          headerOutDir: "/lib/inc",
        },
        source: "/lib/build/Lib.c",
        header: "/lib/inc/Lib.h",
        sourceTree: "/lib",
        headerTree: "/lib",
      },
      {
        name: "one directory, which holds the header too",
        places: { root: "/lib", outDir: "/lib/build" },
        source: "/lib/build/Lib.c",
        header: "/lib/build/Lib.h",
        sourceTree: "/lib",
        headerTree: "/lib",
      },
      {
        name: "a header directory alone",
        places: { root: "/lib", headerOutDir: "/lib/inc" },
        source: "/lib/src/Lib.c",
        header: "/lib/inc/Lib.h",
        sourceTree: "/lib/src",
        headerTree: "/lib",
      },
      {
        name: "no directory",
        places: { root: "/lib" },
        source: "/lib/src/Lib.c",
        header: "/lib/src/Lib.h",
        sourceTree: "/lib/src",
        headerTree: "/lib/src",
      },
      {
        name: "nothing, having no project marker",
        places: { root: undefined },
        source: "/lib/src/Lib.c",
        header: "/lib/src/Lib.h",
        sourceTree: "/lib/src",
        headerTree: "/lib/src",
      },
      {
        name: "nothing, no project's config being read",
        places: undefined,
        source: "/lib/src/Lib.c",
        header: "/lib/src/Lib.h",
        sourceTree: "/lib/src",
        headerTree: "/lib/src",
      },
    ])(
      "is placed by its project, which names $name",
      ({ places, source, header, sourceTree, headerTree }) => {
        const resolver = consumer(places);

        expect(resolver.getOutputPath(file(LIB), ".c")).toBe(source);
        expect(resolver.getHeaderOutputPath(file(LIB), ".h")).toBe(header);
        expect(resolver.sourceTree(LIB, source)).toBe(sourceTree);
        expect(resolver.headerTree(LIB, header)).toBe(headerTree);
      },
    );

    it("control: the run's own file is placed by the run", () => {
      const resolver = consumer({ root: "/lib", outDir: "/lib/build" });

      expect(resolver.getOutputPath(file("/app/src/main.cnx"), ".c")).toBe(
        "/app/build/main.c",
      );
      expect(
        resolver.getHeaderOutputPath(file("/app/shared/part.cnx"), ".h"),
      ).toBe("/app/include/shared/part.h");
    });

    it.each([
      { name: "a project", root: "/lib", path: "src/Lib.cnx" },
      { name: "no project", root: undefined, path: "Lib.cnx" },
    ])("has the path it has in $name", ({ root, path }) => {
      expect(consumer({ root }).pathInOwnProject(LIB)).toBe(path);
    });

    it("asks a directory's project once, and never for the run's own file", () => {
      const places = vi.fn((): IProjectPlaces => ({ root: "/lib" }));
      const fs = disk().addFile("/lib/src/Other.cnx", "");
      const resolver = new PathResolver(
        {
          inputs: ["/app/src"],
          outDir: "/app/build",
          projectRoot: "/app",
          projectPlaces: places,
        },
        fs,
      );

      resolver.getOutputPath(file("/app/src/main.cnx"), ".c");
      resolver.getHeaderOutputPath(file("/app/shared/part.cnx"), ".h");
      expect(places).not.toHaveBeenCalled();

      resolver.getOutputPath(file(LIB), ".c");
      resolver.getHeaderOutputPath(file(LIB), ".h");
      resolver.getOutputPath(file("/lib/src/Other.cnx"), ".c");
      resolver.pathInOwnProject(LIB);
      expect(places.mock.calls).toEqual([["/lib/src"]]);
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
        const resolver = consumer(
          { root: "/lib", headerOutDir },
          plant(disk().addDirectory("/lib")),
        );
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
