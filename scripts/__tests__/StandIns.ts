/**
 * What the tests of the `validate-c` modules put in the place of a compiler, an
 * analysis tool and a generated file.
 */
import { chmodSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import TargetCatalogFile from "../../src/cli/TargetCatalogFile";
import NodeFileSystem from "../../src/cnx/PARSE/1-Discover/NodeFileSystem";
import type IExecFailure from "../../src/cnx/utils/types/IExecFailure";
import type IGccToolchain from "../../src/cnx/utils/types/IGccToolchain";
import type IGeneratedFile from "../types/IGeneratedFile";
import type IProcessRunner from "../types/IProcessRunner";

const ROW = TargetCatalogFile.targets(NodeFileSystem.instance).get(
  "cortex-m4",
)!;

class StandIns {
  /** A compiler that is named after its part, and is not the real one. */
  static toolchain(part: string, cmsisCore = false): IGccToolchain {
    return {
      driverPrefix: `${part}-`,
      archFlags: [`-mcpu=${part}`],
      cmsisCore,
    };
  }

  /** A generated file for a part, whose compiler `toolchain` names. */
  static file(
    path: string,
    part: string,
    changes: Partial<IGeneratedFile> = {},
  ): IGeneratedFile {
    return {
      path,
      language: path.endsWith(".cpp") ? "cpp" : "c",
      compiler: {
        row: { ...ROW, name: part, host_platform: "" },
        toolchain: StandIns.toolchain(part),
      },
      includeDirs: [],
      folders: [],
      uncompilable: false,
      ...changes,
    };
  }

  /** Put a program into `dir` that runs `body`. */
  static program(dir: string, name: string, body: string): void {
    const path = join(dir, name);
    writeFileSync(path, `#!/bin/sh\n${body}\n`, "utf-8");
    chmodSync(path, 0o755);
  }

  /** How a program ended, when only what `how` says is known of it. */
  static end(how: Partial<IExecFailure>): IExecFailure {
    return {
      message: "how it ended",
      stdout: "",
      stderr: "",
      status: undefined,
      signal: undefined,
      ...how,
    };
  }

  /** A runner that records each command line, and ends each run as told. */
  static runner(
    endOf: (args: readonly string[], command: string) => IExecFailure | null,
  ): {
    readonly runner: IProcessRunner;
    readonly calls: (readonly string[])[];
  } {
    const calls: (readonly string[])[] = [];
    return {
      calls,
      runner: {
        run: async (command, args) => {
          calls.push([command, ...args]);
          return endOf(args, command);
        },
      },
    };
  }
}

export default StandIns;
