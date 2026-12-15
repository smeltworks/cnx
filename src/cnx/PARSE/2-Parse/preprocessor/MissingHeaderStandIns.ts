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
 * can write. Each name has a root of its own inside it and a directory inside
 * that (`searched`), searched after every real directory (`-idirafter`), only
 * on the run that needs it. A header added later is found ahead of its
 * stand-in, and the run that asks which of the program's own includes are
 * found (E0972) never sees one. Two names never share a root, so `<Gone>` and
 * `<Gone/Inner.h>` are both read: the compiler skips a directory, or a file
 * where it needs a directory, and searches the next root. This decides which
 * names may be read so, and where.
 */
class MissingHeaderStandIns {
  /** The start of each directory's name, under the system's temporary one */
  static readonly PREFIX = "cnx-missing-headers-";

  /**
   * How many directories inside its root the searched one sits, so that a
   * name climbing out of it with `..` still lands inside the root
   */
  private static readonly DEPTH = 8;

  /** The directories from a root down to the searched one */
  private static readonly CHAIN = Array.from(
    { length: MissingHeaderStandIns.DEPTH },
    (_, level) => `${level}`,
  );

  /** The directory the compiler searches for the `index`th name read empty */
  static searched(made: string, index: number): string {
    return join(made, `${index}`, ...MissingHeaderStandIns.CHAIN);
  }

  /**
   * Whether every one of `names`, as the compiler lists them, can be read as
   * an empty file. Each must be a relative name that lands on a file inside
   * its root (`walk`); an absolute name is searched nowhere. None may be a
   * name `ownText` includes itself, which is the program's own include (E0972)
   * and not a header's.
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
        MissingHeaderStandIns.walk(name) !== null &&
        !own.has(name),
    );
  }

  /** Each directory the empty file for the `index`th name, `name`, needs */
  static directoriesFor(made: string, index: number, name: string): string[] {
    return MissingHeaderStandIns.landing(name).directories.map((directory) =>
      join(made, `${index}`, ...directory),
    );
  }

  /** Where the empty file for the `index`th name, `name`, is written */
  static fileFor(made: string, index: number, name: string): string {
    return join(made, `${index}`, ...MissingHeaderStandIns.landing(name).file);
  }

  /** Where `name` lands, which `canStandIn` admits only when it can */
  private static landing(name: string): {
    readonly directories: readonly string[][];
    readonly file: readonly string[];
  } {
    const landing = MissingHeaderStandIns.walk(name);
    invariant(
      landing !== null,
      "canStandIn admits a name only where it lands on a file inside its root",
    );
    return landing;
  }

  /**
   * Where the compiler lands opening `name` from the searched directory, as
   * the segments below its root: every directory it needs, the searched one
   * first, then each its name passes through, and its file. The compiler
   * opens a name as spelled and a path resolves one segment at a time, so
   * `a/../x.h` needs `a`. Every path is built from these segments, never by
   * joining the name, so none is outside the root whatever the name spells.
   * Null when no empty file can be read so: the name climbs out of the root,
   * or it ends where a directory is (`.`, `Gone/`, `a/..`, `../7`).
   */
  private static walk(name: string): {
    readonly directories: readonly string[][];
    readonly file: readonly string[];
  } | null {
    const position = [...MissingHeaderStandIns.CHAIN];
    const directories = [[...position]];
    const segments = MissingHeaderStandIns.segmentsOf(name);
    const last = segments.pop() ?? "";
    for (const segment of segments) {
      if (segment === "..") {
        if (position.length === 0) return null;
        position.pop();
      } else if (segment !== "." && segment !== "") {
        position.push(segment);
      }
      directories.push([...position]);
    }
    const file = [...position, last];
    const key = (segmentsOfPath: readonly string[]): string =>
      JSON.stringify(segmentsOfPath);
    const directoriesThere = new Set(
      [
        ...MissingHeaderStandIns.CHAIN.map((_, level) =>
          MissingHeaderStandIns.CHAIN.slice(0, level),
        ),
        ...directories,
      ].map(key),
    );
    const namesADirectory = last === "" || last === "." || last === "..";
    return namesADirectory || directoriesThere.has(key(file))
      ? null
      : { directories, file };
  }

  /**
   * A name's segments as this platform's paths split it: `\` separates them
   * only where it is the separator, as it is for the compiler
   */
  private static segmentsOf(name: string): string[] {
    return sep === "\\" ? name.split(/[\\/]/) : name.split("/");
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
