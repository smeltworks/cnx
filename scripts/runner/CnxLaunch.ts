import { mkdirSync } from "node:fs";

import ProgramTarget from "../ProgramTarget";
import TargetMatrix from "../TargetMatrix";
import type IPooledEnd from "../types/IPooledEnd";
import type ProcessPool from "../utils/ProcessPool";
import ToolProcess from "../utils/ToolProcess";
import TranspilerLaunch from "../utils/TranspilerLaunch";
import type IProgram from "./types/IProgram";

/** Starts cnx, for tests that must pass and for tests that it must refuse. */
class CnxLaunch {
  /** The target it is given, which one that its tests name outranks */
  static givenTarget({ tests, target }: IProgram): string | undefined {
    if (!tests.every((test) => test.isGivenTarget)) return undefined;
    return TargetMatrix.ALL.includes(target) ? target : TargetMatrix.HOST;
  }

  static run(program: IProgram, pool: ProcessPool): Promise<IPooledEnd> {
    mkdirSync(program.output, { recursive: true });
    const target = CnxLaunch.givenTarget(program);
    return pool.end(
      process.execPath,
      [
        TranspilerLaunch.COMMAND,
        program.entry,
        ...(target === undefined ? [] : ["--target", target]),
        program.mode === "cpp" ? "--cpp" : "--no-cpp",
        "--include",
        ProgramTarget.SHARED_INCLUDE_DIR,
        "-o",
        program.output,
      ],
      ToolProcess.TIME_LIMIT,
    );
  }
}

export default CnxLaunch;
