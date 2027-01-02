/**
 * Unit tests for EffectiveConfig, with a config file as `ConfigLoader` returns
 * it. `Cli.test.ts` holds how a flag and a config file's value are weighed.
 */
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import EffectiveConfig from "../EffectiveConfig";

describe("EffectiveConfig", () => {
  let project: string;

  beforeEach(() => {
    project = mkdtempSync(join(tmpdir(), "cnx-effective-config-"));
  });

  afterEach(() => {
    rmSync(project, { recursive: true, force: true });
  });

  it("gives a run without arguments what its config file says", () => {
    expect(
      EffectiveConfig.of(
        {},
        {
          _path: join(project, "cnx.config.json"),
          compileCommands: "build/commands.json",
          compileCommandsPath: join(project, "build/commands.json"),
          cppRequired: true,
          debugMode: true,
          headerOut: join(project, "include"),
          noCache: true,
          output: join(project, "out"),
          target: "cortex-m3",
        },
      ),
    ).toEqual({
      input: "",
      outputPath: join(project, "out"),
      // #2861: the config file named both, not the run's arguments
      outputNamedByUser: false,
      headerOutNamedByUser: false,
      includeDirs: [],
      defines: {},
      verbose: false,
      cppRequired: true,
      noCache: true,
      parseOnly: false,
      headerOutDir: join(project, "include"),
      target: "cortex-m3",
      compileCommands: {
        path: join(project, "build/commands.json"),
        written: '"build/commands.json"',
        namedIn: join(project, "cnx.config.json"),
      },
      pioEnv: undefined,
      debugMode: true,
    });
  });

  // #2861: only here is it known which of the two named an output directory
  it("says which output directories the run's arguments named", () => {
    const named = EffectiveConfig.of(
      { outputPath: "build/", headerOutDir: "" },
      { output: "/project/out", headerOut: "/project/include" },
    );
    const fromFile = EffectiveConfig.of(
      {},
      { output: "/project/out", headerOut: "/project/include" },
    );

    expect([named.outputNamedByUser, named.headerOutNamedByUser]).toEqual([
      true,
      true,
    ]);
    expect([fromFile.outputNamedByUser, fromFile.headerOutNamedByUser]).toEqual(
      [false, false],
    );
  });

  it("adds a run's include folders after its config file's, each with the folders `/**` stands for", () => {
    for (const folder of ["shared/parts", "own/deep"]) {
      mkdirSync(join(project, folder), { recursive: true });
    }
    expect(
      EffectiveConfig.of(
        { includeDirs: [join(project, "own/**")] },
        { include: [join(project, "shared/**")] },
      ).includeDirs,
    ).toEqual(
      ["shared", "shared/parts", "own", "own/deep"].map((folder) =>
        join(project, folder),
      ),
    );
  });
});
