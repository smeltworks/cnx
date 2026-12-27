import { mkdirSync } from "node:fs";
import { join } from "node:path";

import TargetMatrix from "../TargetMatrix";
import type IPooledEnd from "../types/IPooledEnd";
import type ProcessPool from "../utils/ProcessPool";
import ToolProcess from "../utils/ToolProcess";
import TranspilerLaunch from "../utils/TranspilerLaunch";
import TestList from "./TestList";
import type IProgram from "./types/IProgram";

/** Starts cnx, for tests that must pass and for tests that it must refuse. */
class CnxLaunch {
  /** The headers that any test may include */
  static readonly HEADERS = join(TestList.FOLDER, "include");

  static run(program: IProgram, pool: ProcessPool): Promise<IPooledEnd> {
    mkdirSync(program.folder, { recursive: true });
    const isGivenTarget = program.tests.every((test) => test.isGivenTarget);
    // A target that its tests name outranks the one that cnx is given
    const given = TargetMatrix.ALL.includes(program.target)
      ? program.target
      : TargetMatrix.HOST;
    return pool.end(
      process.execPath,
      [
        TranspilerLaunch.COMMAND,
        program.entry,
        ...(isGivenTarget ? ["--target", given] : []),
        program.mode === "cpp" ? "--cpp" : "--no-cpp",
        "--no-cache",
        "--include",
        CnxLaunch.HEADERS,
        "-o",
        program.folder,
      ],
      ToolProcess.TIME_LIMIT,
    );
  }
}

export default CnxLaunch;
