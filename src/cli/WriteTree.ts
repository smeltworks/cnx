import { dirname, relative, resolve, sep } from "node:path";

import IncludeDiscovery from "../cnx/PARSE/1-Discover/IncludeDiscovery";
import type IFileSystem from "../cnx/types/IFileSystem";

/**
 * #2861: the tree a file cnx writes belongs to, which is how far up a
 * symbolic link on the way to it is examined.
 *
 * A file placed in a directory inside the project belongs to the project: the
 * repository decides what each directory between the two is, so a link among
 * them that leads out is refused. A file placed anywhere else belongs to the
 * directory it is placed in, which the user named.
 */
class WriteTree {
  /**
   * The project a run on the file `input` is in: its project root, or with
   * none, the directory `input` is in. As the transpiler's own run anchors it.
   */
  static baseOf(input: string, fs: IFileSystem): string {
    const directory = dirname(resolve(input));
    return IncludeDiscovery.findProjectRoot(directory, fs) ?? directory;
  }

  /** The tree of a file placed in `directory`, for a project at `base` */
  static of(base: string, directory: string): string {
    const tail = relative(resolve(base), resolve(directory));
    const inside = tail !== ".." && !tail.startsWith(`..${sep}`);
    return inside ? resolve(base) : resolve(directory);
  }

  /**
   * The tree of the output at `output`, written for the source at `source`.
   * An output beside its source belongs to that directory, where the run read
   * the source from: which trees a run writes into is not decided here.
   */
  static ofOutput(base: string, source: string, output: string): string {
    const directory = dirname(resolve(output));
    return directory === dirname(resolve(source))
      ? directory
      : WriteTree.of(base, directory);
  }
}

export default WriteTree;
