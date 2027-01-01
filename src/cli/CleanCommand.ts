/**
 * CleanCommand
 * Deletes the files a run of the same command line writes
 */

import ResultPrinter from "./ResultPrinter";
import RunPipeline from "./RunPipeline";
import type ICliConfig from "./types/ICliConfig";
import type INamedOutput from "./types/INamedOutput";
import NodeFileSystem from "../cnx/PARSE/1-Discover/NodeFileSystem";
import CaughtError from "../cnx/utils/CaughtError";
import Write from "../cnx/WRITE/1-Write/Write";

/**
 * Command to clean generated output files
 */
class CleanCommand {
  /**
   * Delete what a run of `config` writes: every file 1.1 names for it, in C
   * and in C++ (#2056). The run names them, so a clean follows the includes
   * the run follows and looks where the run writes.
   *
   * A file the run may not replace is not deleted either (#2151): outside the
   * run's own places, one that does not say cnx generated it.
   *
   * @returns the exit code: 1 when the files could not all be named, or one
   *   that is there was not deleted
   */
  static execute(config: ICliConfig): number {
    // A clean reads no cache and makes none
    const pipeline = RunPipeline.of({ ...config, noCache: true });
    if (typeof pipeline === "string") {
      console.error(`Error: ${pipeline}`);
      return 1;
    }

    const named = pipeline.namedOutputs();
    for (const error of named.errors) {
      ResultPrinter.printError(error);
    }

    let deleted = 0;
    let failed = named.errors.length;
    for (const file of named.files) {
      const outcome = CleanCommand.remove(file);
      if (outcome === "deleted") deleted++;
      if (outcome === "failed") failed++;
    }

    if (deleted === 0) {
      console.log("No generated files found to delete.");
    } else {
      console.log(`Deleted ${deleted} generated file(s).`);
    }
    return failed === 0 ? 0 : 1;
  }

  /** Delete one named output, when it is there and the run may replace it */
  private static remove(file: INamedOutput): "deleted" | "absent" | "failed" {
    // A file that is not there is not an error for our purposes.
    if (!NodeFileSystem.instance.exists(file.path)) {
      return "absent";
    }
    if (file.refusals.length > 0) {
      console.error(`Error: ${file.refusals[0]}`);
      return "failed";
    }
    try {
      Write.remove(NodeFileSystem.instance, file.path, file.tree);
      console.log(`  Deleted: ${file.path}`);
      return "deleted";
    } catch (err: unknown) {
      console.error(
        `  Failed to delete ${file.path}: ${CaughtError.messageOf(err)}`,
      );
      return "failed";
    }
  }
}

export default CleanCommand;
