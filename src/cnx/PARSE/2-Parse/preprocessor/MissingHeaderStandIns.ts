import { isAbsolute, join, resolve, sep } from "node:path";

import invariant from "../../../utils/invariant";
import type IStandIn from "./types/IStandIn";

/**
 * Owner decision 1 (2026-12-14, #2602): a missing include in the cnx program
 * itself is an error, while a missing include inside a C/C++ header is
 * ignored. cnx does not fix C: it reads an include the compiler finds nowhere
 * as an empty file, and a name the program needs that nothing then declares
 * is an undefined error like any other. Being read, the empty file is found
 * for the rest of that run, so a `__has_include` of its name is true there.
 *
 * The compiler run makes the empty files in a new directory only this user
 * can write. Each name has a root of its own inside it, and a directory below
 * that root (`IStandIn.searched`) is searched after every real directory
 * (`-idirafter`), only on the run that needs it. A header added later is
 * found ahead of its stand-in, and the run that asks which of the program's
 * own includes are found (E0972) never sees one. Two names never share a
 * root, so `<Gone>` and `<Gone/Inner.h>` are both read: the compiler skips a
 * directory, or a file where it needs a directory, and searches the next
 * root. The searched directory sits as deep below its root as the furthest
 * any name climbs with `..`, so every name lands inside its root, in a chain
 * of directories whose name no listed name spells.
 */
class MissingHeaderStandIns {
  /** The start of each directory's name, under the system's temporary one */
  static readonly PREFIX = "cnx-missing-headers-";

  /**
   * Whether every one of `names`, as the compiler lists them, can be read as
   * an empty file. Each must be a relative name some file can have: an
   * absolute name is searched nowhere, and none can have a name that ends
   * where a directory is (`walk`). None may be a name `ownText` includes
   * itself, which is the program's own include (E0972) and not a header's.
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
        !own.has(name) &&
        MissingHeaderStandIns.walk(
          name,
          MissingHeaderStandIns.chainFor([name]),
        ) !== null,
    );
  }

  /**
   * Where each of `names` is read as an empty file, in the order given, in
   * the `round`th directory inside `made`: a round places every name again,
   * since a name it adds can climb further than the ones before it
   */
  static placed(
    made: string,
    round: number,
    names: readonly string[],
  ): IStandIn[] {
    const chain = MissingHeaderStandIns.chainFor(names);
    return names.map((name, index) => {
      const landing = MissingHeaderStandIns.walk(name, chain);
      invariant(
        landing !== null,
        "canStandIn admits a name only where it lands on a file inside its root",
      );
      const root = join(made, `${round}`, `${index}`);
      return {
        searched: join(root, ...chain),
        directories: landing.directories.map((directory) =>
          join(root, ...directory),
        ),
        file: join(root, ...landing.file),
      };
    });
  }

  /**
   * Whether `path`, a file the compiler listed, was found through one of
   * `placed`'s searched directories, and if so the name it was found by, as
   * spelled after that directory, and whether it is that name's empty file.
   * Null for a file found anywhere else. A name first met after its round
   * was placed can climb further than the roots are deep, out of them, to a
   * real file: that is a miss for the next round to place, never a read.
   */
  static throughRoot(
    placed: readonly IStandIn[],
    path: string,
  ): { readonly name: string; readonly empty: boolean } | null {
    const root = placed.find((standIn) =>
      path.startsWith(standIn.searched + sep),
    );
    if (root === undefined) return null;
    const opened = resolve(path);
    return {
      name: path.slice(root.searched.length + 1),
      empty: placed.some((standIn) => standIn.file === opened),
    };
  }

  /**
   * The directories from a root down to the one searched for `names`: as
   * many as the furthest any of them climbs, each named what none of them
   * spells, so no name lands on one
   */
  private static chainFor(names: readonly string[]): string[] {
    const spelled = new Set(names.flatMap(MissingHeaderStandIns.segmentsOf));
    let link = 0;
    while (spelled.has(`${link}`)) link++;
    const depth = Math.max(0, ...names.map(MissingHeaderStandIns.climbs));
    return Array.from({ length: depth }, () => `${link}`);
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

  /**
   * Where the compiler lands opening `name` from the searched directory, as
   * the segments below its root, `chain` down: every directory it needs, the
   * searched one first, then each its name passes through, and its file. The
   * compiler opens a name as spelled and a path resolves one segment at a
   * time, so `a/../x.h` needs `a`. Every path is built from these segments,
   * never by joining the name, so none is outside the root whatever the name
   * spells. Null when the name climbs out of the root, or ends where a
   * directory is, which no file can: `.`, `Gone/`, `a/..`, `a/../a`.
   */
  private static walk(
    name: string,
    chain: readonly string[],
  ): {
    readonly directories: readonly string[][];
    readonly file: readonly string[];
  } | null {
    const position = [...chain];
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
      [...chain.map((_, level) => chain.slice(0, level)), ...directories].map(
        key,
      ),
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
