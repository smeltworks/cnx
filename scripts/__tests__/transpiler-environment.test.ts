/**
 * The environment in which the scripts run the transpiler. What a test says
 * must not depend on what its developer has installed, so nothing that cnx
 * reads there may lead to a developer's folder or compiler.
 *
 * Which variables those are is asked of cnx's own readers. One that cnx learns
 * to read later fails here until the environment leaves it out.
 */

import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import CrossCompilerVariable from "../../src/cnx/PARSE/1-Discover/CrossCompilerVariable";
import IncludeDiscovery from "../../src/cnx/PARSE/1-Discover/IncludeDiscovery";
import PlatformIOIni from "../../src/cnx/PARSE/1-Discover/PlatformIOIni";
import type TEnvironment from "../../src/cnx/PARSE/1-Discover/types/TEnvironment";
import MockFileSystem from "../../src/cli/__tests__/MockFileSystem";
import ToolchainFolderLayouts from "../../src/cnx/utils/ToolchainFolderLayouts";
import SourceModule from "../utils/SourceModule";
import TrackedFiles from "../utils/TrackedFiles";
import TranspilerEnvironment from "../utils/TranspilerEnvironment";

const PLATFORMS = ["linux", "darwin", "win32"] as const;

/** Each variable that cnx asks for, where it looks for tools and headers */
function variablesRead(): string[] {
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
  return [...read].sort((a, b) => a.localeCompare(b));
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

  it("keeps the rest, such as the PATH that the compilers are on", () => {
    expect(TranspilerEnvironment.variables().PATH).toBe(before.PATH);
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

  it("is entered wherever a script runs the transpiler on the project's files", () => {
    const outside = TrackedFiles.list(SourceModule.rootDir, [
      "scripts/*.ts",
    ]).filter((path) => {
      const source = readFileSync(join(SourceModule.rootDir, path), "utf-8");
      return (
        /\bnew Transpiler\(/.test(source) &&
        !source.includes("TranspilerEnvironment.enter()")
      );
    });

    // It migrates a developer's own project, where cnx must find what a build
    // of that project finds
    expect(outside).toEqual(["scripts/migrate-adr-071.ts"]);
  });

  it("is given to the CLI by a shell script that runs it", () => {
    const outside = TrackedFiles.list(SourceModule.rootDir, [
      "scripts/*.sh",
    ]).filter((path) => {
      const source = readFileSync(join(SourceModule.rootDir, path), "utf-8");
      return (
        /\bbin\/cnx\.js|\bdist\/index\.js/.test(source) &&
        !source.includes("TranspilerEnvironment.variables()")
      );
    });

    expect(outside).toEqual([]);
  });
});
