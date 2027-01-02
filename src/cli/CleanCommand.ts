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
   * Only a file that says cnx generated it is deleted. Any other is left:
   * outside the run's own places it is what the run may not replace (#2151),
   * an error, and inside them it is a file of the person's own, such as a
   * hand-written `.cpp` beside a cnx source, and is named.
   *
   * @returns the exit code: 1 when the files could not all be named, one the
   *   run may not replace is there, or one could not be deleted
   */
  static execute(config: ICliConfig): number {
    const pipeline = RunPipeline.of(config);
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
  private static remove(
    file: INamedOutput,
  ): "deleted" | "absent" | "left" | "failed" {
    // A file that is not there is not an error for our purposes.
    if (!NodeFileSystem.instance.exists(file.path)) {
      return "absent";
    }
    if (file.refusals.length > 0) {
      console.error(`Error: ${file.refusals[0]}`);
      return "failed";
    }
    // In the run's own places too: a file cnx did not generate is not a
    // generated file, whichever language the run before was in
    if (file.notGenerated) {
      console.log(
        `  Left: ${file.path} (it does not say that cnx generated it)`,
      );
      return "left";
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
