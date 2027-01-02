import { isAbsolute, relative, resolve, sep } from "node:path";

/**
 * Whether one path is inside another: the one test of it (#2861). It was
 * written as `relative(...).startsWith("..")` at each site, which reads a
 * directory named `..cache` as outside, and reads a path on another Windows
 * drive, which `relative` returns whole, as inside.
 */
class PathWithin {
  /**
   * `path` as spelled from `root` when `root` holds it: `""` when the two are
   * one path. Null when `path` is outside `root`.
   */
  static tail(root: string, path: string): string | null {
    const tail = relative(resolve(root), resolve(path));
    const outside =
      tail === ".." || tail.startsWith(`..${sep}`) || isAbsolute(tail);
    return outside ? null : tail;
  }
}

export default PathWithin;
