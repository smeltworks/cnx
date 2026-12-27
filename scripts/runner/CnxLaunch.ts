import { mkdirSync } from "node:fs";

import TargetMatrix from "../TargetMatrix";
import type IPooledEnd from "../types/IPooledEnd";
import type ProcessPool from "../utils/ProcessPool";
import TranspilerLaunch from "../utils/TranspilerLaunch";
import type TestPlace from "./TestPlace";
import type IProgram from "./types/IProgram";

/** Starts cnx, for tests that must pass and for tests that it must refuse. */
class CnxLaunch {
  /** The target it is given, which one that its tests name outranks */
  static givenTarget({ tests, target }: IProgram): string | undefined {
    if (!tests.every((test) => test.isGivenTarget)) return undefined;
    return TargetMatrix.ALL.includes(target) ? target : TargetMatrix.HOST;
  }

  static run(
    place: TestPlace,
    program: IProgram,
    pool: ProcessPool,
  ): Promise<IPooledEnd> {
    mkdirSync(program.output, { recursive: true });
    const target = CnxLaunch.givenTarget(program);
    return TranspilerLaunch.pooled(pool, [
      program.entry,
      ...(target === undefined ? [] : ["--target", target]),
      program.mode === "cpp" ? "--cpp" : "--no-cpp",
      "--include",
      place.sharedInclude,
      "-o",
      program.output,
    ]);
  }
}

export default CnxLaunch;
