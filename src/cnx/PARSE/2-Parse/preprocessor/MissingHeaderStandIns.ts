import { isAbsolute, join, sep } from "node:path";

import invariant from "../../../utils/invariant";

/**
 * Owner decision 1 (2026-12-14, #2602): a missing include in the cnx program
 * itself is an error, while a missing include inside a C/C++ header is
 * ignored. cnx does not fix C: it reads an include the compiler finds nowhere
 * as an empty file, and a name the program needs that nothing then declares
 * is an undefined error like any other. Being read, the empty file is found
 * for the rest of that run, so a `__has_include` of its name is true there.
 *
 * The compiler run makes the empty files in a new directory only this user
 * can write, and searches a directory inside it (`searched`) after every real
 * directory (`-idirafter`), only on the run that needs it. A header added
 * later is found ahead of its stand-in, and the run that asks which of the
 * program's own includes are found (E0972) never sees one. This decides which
 * names may be read so, and where.
 */
class MissingHeaderStandIns {
  /** The start of each directory's name, under the system's temporary one */
  static readonly PREFIX = "cnx-missing-headers-";

  /**
   * How many directories inside the one made the searched one sits, so that
   * a name climbing out of it with `..` still lands inside the one made
   */
  private static readonly DEPTH = 8;

  /** The directory the compiler searches, `DEPTH` levels inside `made` */
  static searched(made: string): string {
    const levels = Array.from(
      { length: MissingHeaderStandIns.DEPTH },
      (_, level) => `${level}`,
    );
    return join(made, ...levels);
  }

  /**
   * Whether every one of `names`, as the compiler lists them, can be read as
   * an empty file. Each must be a relative name climbing no more than `DEPTH`
   * levels with `..`, so its file stays inside the directory made; an absolute
   * name is searched nowhere. None may be a name `ownText` includes itself,
   * which is the program's own include (E0972) and not a header's.
   */
  static canStandIn(names: readonly string[], ownText: string | null): boolean {
    if (names.length === 0) return false;
    const own =
      ownText === null
        ? new Set<string>()
        : MissingHeaderStandIns.includedBy(ownText);
    return names.every(
      (name) =>
        !isAbsolute(name) &&
        MissingHeaderStandIns.climbs(name) <= MissingHeaderStandIns.DEPTH &&
        !own.has(name),
    );
  }

  /**
   * Each directory an empty file for `name` needs, the searched one first,
   * then each its name passes through: the compiler opens the name as
   * spelled, and a path resolves one name at a time, so `a/../x.h` needs `a`
   * and `../x.h` the searched directory itself, where its file is beside it
   */
  static directoriesFor(made: string, name: string): string[] {
    let directory = MissingHeaderStandIns.searched(made);
    const directories = [directory];
    for (const segment of MissingHeaderStandIns.segmentsOf(name).slice(0, -1)) {
      directory = join(directory, segment);
      directories.push(MissingHeaderStandIns.inside(made, directory));
    }
    return directories;
  }

  /** Where the empty file for `name` is written */
  static fileFor(made: string, name: string): string {
    return MissingHeaderStandIns.inside(
      made,
      join(MissingHeaderStandIns.searched(made), name),
    );
  }

  /** `path`, which `canStandIn` keeps inside `made` or at it */
  private static inside(made: string, path: string): string {
    invariant(
      path === made || path.startsWith(made + sep),
      "a name read as an empty file is written inside the directory made for it (canStandIn)",
    );
    return path;
  }

  /**
   * A name's segments as this platform's paths split it: `\` separates them
   * only where it is the separator, as it is for the compiler and `join`
   */
  private static segmentsOf(name: string): string[] {
    return sep === "\\" ? name.split(/[\\/]/) : name.split("/");
  }

  /** How many levels above the directory it is searched from `name` reaches */
  private static climbs(name: string): number {
    let level = 0;
    let lowest = 0;
    for (const segment of MissingHeaderStandIns.segmentsOf(name)) {
      if (segment === "..") {
        level--;
      } else if (segment !== "." && segment !== "") {
        level++;
      }
      lowest = Math.min(lowest, level);
    }
    return -lowest;
  }

  /** The names `text`'s own `#include` lines spell, without `<>` or `""` */
  private static includedBy(text: string): Set<string> {
    const names = new Set<string>();
    const directive =
      /^[ \t]*#[ \t]*include(?:_next)?[ \t]*[<"]([^>"\n]+)[>"]/gm;
    for (const match of text.matchAll(directive)) {
      names.add(match[1]);
    }
    return names;
  }
}

export default MissingHeaderStandIns;
