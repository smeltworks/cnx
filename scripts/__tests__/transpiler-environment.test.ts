/**
 * The environment in which the scripts run the transpiler. What a test says
 * must not depend on what its developer has installed, so nothing that cnx
 * reads there may lead to a developer's folder or compiler.
 *
 * Which variables those are is asked of cnx's own readers, in `variablesRead`
 * and `variablesThatFindCompilers`. A variable that one of them learns to read
 * fails here until the environment leaves it out, and so does a module that is
 * not known to read the environment or to hand it on.
 */

import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import CompilerIdentity from "../../src/cnx/PARSE/1-Discover/CompilerIdentity";
import CompilerLocation from "../../src/cnx/PARSE/1-Discover/CompilerLocation";
import CrossCompilerVariable from "../../src/cnx/PARSE/1-Discover/CrossCompilerVariable";
import IncludeDiscovery from "../../src/cnx/PARSE/1-Discover/IncludeDiscovery";
import PlatformIOIni from "../../src/cnx/PARSE/1-Discover/PlatformIOIni";
import type TEnvironment from "../../src/cnx/PARSE/1-Discover/types/TEnvironment";
import MockFileSystem from "../../src/cli/__tests__/MockFileSystem";
import ToolchainFolderLayouts from "../../src/cnx/utils/ToolchainFolderLayouts";
import SourceModule from "../utils/SourceModule";
import TrackedFiles from "../utils/TrackedFiles";
import TranspilerEnvironment from "../utils/TranspilerEnvironment";
import SourceScan from "./SourceScan";

const PLATFORMS = ["linux", "darwin", "win32"] as const;

/**
 * A value taken from the environment, by any name that cnx has for that, or the
 * whole of it
 */
const READ =
  /\bprocess\.env\b|\b(?:environment|search\.variables)(?:\.[A-Z]|\[)/g;

/** A run of the transpiler, or of the part of it that reads a project */
const RUNS_CNX = /\b(?:new Transpiler|Discover\.run|RunAnchor\.at)\(/;

/** The names that `work` asks an environment for */
function namesAsked(work: (variables: TEnvironment) => void): string[] {
  const read = new Set<string>();
  const variables: TEnvironment = new Proxy(
    {},
    {
      get: (_variables, name): undefined => {
        read.add(String(name));
        return undefined;
      },
    },
  );
  work(variables);
  return [...read].sort((a, b) => a.localeCompare(b));
}

/** Each variable that cnx asks for, where it looks for tools and headers */
function variablesRead(): string[] {
  return namesAsked((variables) => {
    for (const platform of PLATFORMS) {
      for (const layout of ToolchainFolderLayouts.all()) {
        layout.root({ home: "/home/developer", variables, platform });
      }
    }
    const project = new MockFileSystem();
    project.addFile("/project/platformio.ini", "[env:one]\nboard = uno\n");
    PlatformIOIni.read("/project", project, variables);
    CrossCompilerVariable.compiler(variables);
    IncludeDiscovery.discoverIncludePaths(
      "/project/main.cnx",
      project,
      variables,
    );
  });
}

/** Each variable by which cnx finds the file that a compiler's name stands for */
function variablesThatFindCompilers(): string[] {
  return namesAsked((variables) => {
    const machine = new MockFileSystem();
    machine.addFile("/usr/lib/ccache/ccache", "");
    CompilerLocation.onPath("gcc", variables, machine);
    CompilerIdentity.filesRun("/usr/lib/ccache/ccache", variables, machine);
  });
}

describe("TranspilerEnvironment", () => {
  const before = { ...process.env };

  afterEach(() => {
    for (const name of Object.keys(process.env)) delete process.env[name];
    Object.assign(process.env, before);
  });

  it("is held to the variables that cnx reads", () => {
    expect(variablesRead()).toEqual(
      expect.arrayContaining(["CNX_CROSS_COMPILER", "HOME", "IDF_TOOLS_PATH"]),
    );
  });

  it("is held to every module of cnx that reads the environment", () => {
    const readers = SourceScan.scan(READ).map((hit) => hit.file);
    const known = [
      // For `~` in a path that the user gives
      "src/cli/PathNormalizer.ts",
      // Whether a unit test imports it
      "src/cli/index.ts",
      // These hand all of it to one of the readers below
      "src/cli/MachineToolchain.ts",
      "src/cli/ToolchainProbes.ts",
      "src/cnx/PARSE/1-Discover/Discover.ts",
      // And this one to the compiler that cnx starts, which reads the last
      // three names of the next test
      "src/cnx/PARSE/2-Parse/preprocessor/SearchList.ts",
      // `variablesThatFindCompilers` asks these
      "src/cnx/PARSE/1-Discover/CompilerIdentity.ts",
      "src/cnx/PARSE/1-Discover/CompilerLocation.ts",
      // `variablesRead` asks these
      "src/cnx/PARSE/1-Discover/CrossCompilerVariable.ts",
      "src/cnx/PARSE/1-Discover/IncludeDiscovery.ts",
      "src/cnx/PARSE/1-Discover/PlatformIOIni.ts",
      "src/cnx/utils/ToolchainFolderLayouts.ts",
    ];
    expect(new Set(readers)).toEqual(new Set(known));
  });

  // The last three are GCC's, which cnx starts
  it.each([
    ...variablesRead(),
    "CPATH",
    "C_INCLUDE_PATH",
    "CPLUS_INCLUDE_PATH",
  ])("takes no %s from the developer", (name) => {
    process.env[name] = "/of/the/developer";

    expect(TranspilerEnvironment.variables()[name]).not.toBe(
      "/of/the/developer",
    );
  });

  it.each(PLATFORMS)("has no build tool's folder on %s", (platform) => {
    const variables = TranspilerEnvironment.variables();
    const home = variables.HOME ?? "";

    const roots = ToolchainFolderLayouts.all().map((layout) =>
      layout.root({ home, variables, platform }),
    );

    expect(roots.filter((root) => existsSync(root))).toEqual([]);
    expect(roots.filter((root) => !root.startsWith(home))).toEqual([]);
  });

  it("has one home folder by both of its names", () => {
    const variables = TranspilerEnvironment.variables();

    expect(variables.HOME).not.toBe(before.HOME);
    expect(variables.USERPROFILE).toBe(variables.HOME);
  });

  // Where the compilers of this machine are, as every tool finds them. ccache
  // looks along CCACHE_PATH in place of PATH, for cnx as for the harness: with
  // the one kept and the other left out, the two would run other compilers.
  it("keeps the variables by which a compiler's name is a file", () => {
    const names = variablesThatFindCompilers();
    expect(new Set(names)).toEqual(new Set(["CCACHE_PATH", "PATH", "Path"]));
    for (const name of names) process.env[name] = `/of/this/machine/${name}`;

    const variables = TranspilerEnvironment.variables();

    expect(names.map((name) => variables[name])).toEqual(
      names.map((name) => `/of/this/machine/${name}`),
    );
  });

  it("lets a launch run, which a unit test's own mark would stop", () => {
    process.env.VITEST = "true";

    expect(TranspilerEnvironment.variables().VITEST).toBeUndefined();
  });

  it("is entered by a process that runs the transpiler itself", () => {
    const home = TranspilerEnvironment.variables().HOME;
    process.env.CNX_CROSS_COMPILER = "/of/the/developer/gcc";

    TranspilerEnvironment.enter();

    expect(homedir()).toBe(home);
    expect(process.env.HOME).toBe(home);
    expect(process.env.CNX_CROSS_COMPILER).toBeUndefined();
  });

  it("is left again when the work in it is done, or has failed", () => {
    process.env.CNX_CROSS_COMPILER = "/of/the/developer/gcc";
    delete process.env.USERPROFILE;
    const developers = { ...process.env };

    const inside = TranspilerEnvironment.within(() => ({ ...process.env }));
    expect(inside).toEqual(
      expect.objectContaining({ HOME: TranspilerEnvironment.variables().HOME }),
    );
    expect(inside.CNX_CROSS_COMPILER).toBeUndefined();
    expect({ ...process.env }).toEqual(developers);

    const fails = () =>
      TranspilerEnvironment.within(() => {
        throw new Error("no such project");
      });
    expect(fails).toThrow("no such project");
    expect({ ...process.env }).toEqual(developers);
  });

  it.each([
    "await new Transpiler(config, fs).transpile(input)",
    "Discover.run(input, anchor, settings, fs, [])",
    "RunAnchor.at(entry, null, settings, fs).includeDirs",
  ])("is asked of a script that has %j", (source) => {
    expect(RUNS_CNX.test(source)).toBe(true);
  });

  it("is entered wherever a script runs the transpiler on the project's files", () => {
    const outside = TrackedFiles.list(SourceModule.rootDir, [
      "scripts/*.ts",
    ]).filter((path) => {
      const source = readFileSync(join(SourceModule.rootDir, path), "utf-8");
      return (
        RUNS_CNX.test(source) &&
        !/\bTranspilerEnvironment\.(?:enter|within)\(/.test(source)
      );
    });

    // It migrates a developer's own project, where cnx must find what a build
    // of that project finds
    expect(outside).toEqual(["scripts/migrate-adr-071.ts"]);
  });
});
