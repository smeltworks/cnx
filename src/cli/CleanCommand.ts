/**
 * CleanCommand
 * Deletes generated files (.c, .cpp, .h, .hpp) that have matching .cnx sources
 */

import { basename, dirname, join, resolve } from "node:path";
import InputExpansion from "../cnx/PARSE/1-Discover/InputExpansion";
import PathResolver from "../cnx/PARSE/1-Discover/PathResolver";
import NodeFileSystem from "../cnx/PARSE/1-Discover/NodeFileSystem";
import RunAnchor from "../cnx/PARSE/1-Discover/RunAnchor";
import CaughtError from "../cnx/utils/CaughtError";
import Write from "../cnx/WRITE/1-Write/Write";
import CnxSourcePath from "../cnx/utils/CnxSourcePath";

/** How many files one pass over the outputs deleted, and could not delete */
interface ICleanCount {
  deleted: number;
  failed: number;
}

/**
 * Command to clean generated output files
 */
class CleanCommand {
  /**
   * Discover CNX files from entry point.
   * Returns null if none found or on error.
   */
  private static discoverCnxFiles(input: string): string[] | null {
    try {
      const cnxFiles = InputExpansion.expandInputs(
        [input],
        NodeFileSystem.instance,
      );
      if (cnxFiles.length === 0) {
        console.log("No .cnx files found. Nothing to clean.");
        return null;
      }
      return cnxFiles;
    } catch (error) {
      console.error(`Error: ${error}`);
      return null;
    }
  }

  /**
   * Delete generated files for a given set of extensions.
   * @returns how many were deleted, and how many could not be
   */
  private static deleteGeneratedFiles(
    baseName: string,
    relativePath: string | null,
    targetDir: string,
    extensions: string[],
    treeOf: (output: string) => string,
  ): ICleanCount {
    const count = { deleted: 0, failed: 0 };
    for (const ext of extensions) {
      const outputPath = relativePath
        ? join(targetDir, CnxSourcePath.withExtension(relativePath, ext))
        : join(targetDir, baseName + ext);
      const outcome = this.deleteIfExists(outputPath, treeOf(outputPath));
      if (outcome === "deleted") count.deleted++;
      if (outcome === "failed") count.failed++;
    }
    return count;
  }

  /**
   * Execute the clean command
   *
   * @param input - Entry point .cnx file
   * @param outDir - Output directory for code files
   * @param headerOutDir - Optional separate output directory for headers
   * @param namedByUser - #2861: which of the two the run's arguments named
   * @returns the exit code: 1 when a file could not be deleted
   */
  static execute(
    input: string,
    outDir: string,
    headerOutDir?: string,
    namedByUser: { outDir: boolean; headerOutDir: boolean } = {
      outDir: false,
      headerOutDir: false,
    },
  ): number {
    if (!outDir) {
      console.log("No output directory specified. Nothing to clean.");
      return 0;
    }

    const cnxFiles = this.discoverCnxFiles(input);
    if (!cnxFiles) return 0;

    // The resolver a run on `input` places its output with, so each file is
    // deleted from the tree it was written into (#2861)
    const pathResolver = new PathResolver(
      {
        inputs: [dirname(resolve(input))],
        outDir,
        outDirNamedByUser: namedByUser.outDir,
        headerOutDir,
        headerOutDirNamedByUser: namedByUser.headerOutDir,
        projectRoot: RunAnchor.projectRootFrom(input, NodeFileSystem.instance),
      },
      NodeFileSystem.instance,
    );
    const resolvedOutDir = resolve(outDir);
    const resolvedHeaderDir = resolve(pathResolver.headerRoot());

    let deletedCount = 0;
    let failedCount = 0;

    for (const cnxFile of cnxFiles) {
      const baseName = CnxSourcePath.stem(basename(cnxFile));
      const relativePath = pathResolver.getRelativePathFromInputs(cnxFile);

      const counts = [
        // Delete code files (.c and .cpp)
        this.deleteGeneratedFiles(
          baseName,
          relativePath,
          resolvedOutDir,
          [".c", ".cpp"],
          (output) => pathResolver.sourceTree(cnxFile, output),
        ),
        // Delete header files (.h and .hpp)
        this.deleteGeneratedFiles(
          baseName,
          relativePath,
          resolvedHeaderDir,
          [".h", ".hpp"],
          (output) => pathResolver.headerTree(cnxFile, output),
        ),
      ];
      for (const count of counts) {
        deletedCount += count.deleted;
        failedCount += count.failed;
      }
    }

    if (deletedCount === 0) {
      console.log("No generated files found to delete.");
    } else {
      console.log(`Deleted ${deletedCount} generated file(s).`);
    }
    return failedCount === 0 ? 0 : 1;
  }

  /**
   * Delete a file if it exists
   */
  private static deleteIfExists(
    filePath: string,
    within: string,
  ): "deleted" | "absent" | "failed" {
    // A file that is not there is not an error for our purposes.
    if (!NodeFileSystem.instance.exists(filePath)) {
      return "absent";
    }
    try {
      Write.remove(NodeFileSystem.instance, filePath, within);
      console.log(`  Deleted: ${filePath}`);
      return "deleted";
    } catch (err: unknown) {
      console.error(
        `  Failed to delete ${filePath}: ${CaughtError.messageOf(err)}`,
      );
      return "failed";
    }
  }
}

export default CleanCommand;
