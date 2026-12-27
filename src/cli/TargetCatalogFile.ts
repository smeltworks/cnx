/**
 * ADR-049: the target catalog shipped with this compiler.
 *
 * Found by `Installation`, which 1.1 Discover owns. Read through the port the run is handed, like every other file
 * (#1653): a port models the whole filesystem, the compiler's installation
 * included, so a test double that stands in for one seeds the catalog, as
 * `MockFileSystem` does.
 *
 * Read and validated on each call, so a caller asks only when it needs the
 * answer. #1444 moved this module under a pass root, where #1452 box 4 forbids
 * mutable state, and it held a per-port `WeakMap` cache written on first use.
 * The cache is gone rather than moved, since moving it would only put the same
 * state somewhere no guard scans. A read is a parse by the cnx grammar, unless
 * the CLI's bundle holds the answer (`BundledCatalog`). The first parse in a
 * process took about 300 ms of CPU time and the twentieth about 80 (measured
 * 2026-12-24, five processes on a busy laptop). The CLI makes one read for the
 * help it prints and no other: a transpile parses the text 1.1 read
 * (`CatalogReads.test.ts`).
 *
 * Names match exactly: `TEENSY41` is not `teensy41`. Nothing here decides a
 * run's target. 1.4 Resolve settles that once, from every file's pragmas and
 * the target option.
 */
import Installation from "../cnx/PARSE/1-Discover/Installation";
import TargetCatalogParser from "../cnx/PARSE/2-Parse/TargetCatalogParser";
import TargetDescriptions from "../cnx/PARSE/2-Parse/TargetDescriptions";
import BuildMachine from "../cnx/utils/BuildMachine";
import type ITargetDescription from "../cnx/types/ITargetDescription";
import type IFileSystem from "../cnx/types/IFileSystem";

class TargetCatalogFile {
  /**
   * Every target name, aliases included, to the description it denotes, and
   * `host` to this machine's row. The catalog is an installation file, so a
   * port that models the filesystem models the installation too.
   */
  static targets(fs: IFileSystem): ReadonlyMap<string, ITargetDescription> {
    const path = TargetCatalogFile.locate(fs);
    return TargetDescriptions.catalog(
      TargetCatalogParser.parse(fs.readFile(path)),
      path,
      BuildMachine.platform(),
    );
  }

  /** Every name the catalog defines, aliases included */
  static names(fs: IFileSystem): string[] {
    return [...TargetCatalogFile.targets(fs).keys()];
  }

  /** The catalog's path; throws if the installation has none */
  static locate(fs: IFileSystem): string {
    return Installation.catalog(fs);
  }
}

export default TargetCatalogFile;
