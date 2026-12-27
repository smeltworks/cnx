import { mkdirSync } from "node:fs";
import { join } from "node:path";

import type IExecFailure from "../../src/cnx/utils/types/IExecFailure";
import type ProcessPool from "../utils/ProcessPool";
import ToolProcess from "../utils/ToolProcess";
import TranspilerLaunch from "../utils/TranspilerLaunch";
import TestList from "./TestList";
import type ICnxLaunch from "./types/ICnxLaunch";

/** Starts cnx, for tests that must pass and for tests that it must refuse. */
class CnxLaunch {
  /** The headers that any test may include */
  static readonly HEADERS = join(TestList.FOLDER, "include");

  /** @returns how it failed, or null when it transpiled everything */
  static run(
    launch: ICnxLaunch,
    pool: ProcessPool,
  ): Promise<IExecFailure | null> {
    mkdirSync(launch.folder, { recursive: true });
    return pool.run(
      process.execPath,
      [
        TranspilerLaunch.COMMAND,
        launch.entry,
        "--target",
        launch.target,
        launch.mode === "cpp" ? "--cpp" : "--no-cpp",
        "--no-cache",
        "--include",
        CnxLaunch.HEADERS,
        "-o",
        launch.folder,
      ],
      ToolProcess.TIME_LIMIT,
    );
  }
}

export default CnxLaunch;
