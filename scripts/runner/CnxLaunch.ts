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

  /** The target it is given, which one that its tests name outranks */
  static givenTarget({ tests, target }: IProgram): string | undefined {
    if (!tests.every((test) => test.isGivenTarget)) return undefined;
    return TargetMatrix.ALL.includes(target) ? target : TargetMatrix.HOST;
  }

  static run(program: IProgram, pool: ProcessPool): Promise<IPooledEnd> {
    mkdirSync(program.folder, { recursive: true });
    const target = CnxLaunch.givenTarget(program);
    return pool.end(
      process.execPath,
      [
        TranspilerLaunch.COMMAND,
        program.entry,
        ...(target === undefined ? [] : ["--target", target]),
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
