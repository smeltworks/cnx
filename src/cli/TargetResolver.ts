/**
 * ADR-049: a target name to its description, from the target catalog
 * (`targets/targets.cnx`). Nothing here holds a second list of targets, and
 * nothing here decides a run's target -- 1.4 Resolve settles that once, from
 * every file's pragmas and the target option.
 */

import type ITargetDescription from "../cnx/types/ITargetDescription";
import TargetCatalogFile from "./TargetCatalogFile";
import type IFileSystem from "../cnx/types/IFileSystem";

class TargetResolver {
  /**
   * The catalog's description for a named target, or undefined when the name
   * is unknown. Names match exactly (ADR-049): `TEENSY41` is not `teensy41`.
   *
   * It takes the catalog that the caller has read, since each read parses the
   * file (`TargetCatalogFile`) and a caller may ask for thousands of names.
   */
  static byName(
    name: string | undefined,
    catalog: ReadonlyMap<string, ITargetDescription>,
  ): ITargetDescription | undefined {
    return name ? catalog.get(name) : undefined;
  }

  /** Every name the catalog defines, aliases included */
  static names(fs: IFileSystem): string[] {
    return [...TargetCatalogFile.targets(fs).keys()];
  }
}

export default TargetResolver;
