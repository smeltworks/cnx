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
