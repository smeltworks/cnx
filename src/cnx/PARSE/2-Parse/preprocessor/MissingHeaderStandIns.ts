import { isAbsolute } from "node:path";

/**
 * Owner decision 1 (2026-12-14, #2602): a missing include in the cnx program
 * itself is an error, while a missing include inside a C/C++ header is
 * ignored. cnx does not fix C: it keeps the header's own `#if` branches, reads
 * an include the compiler finds nowhere as an empty file, and a name the
 * program needs that nothing then declares is an undefined error like any
 * other.
 *
 * The compiler run makes the empty files in a new directory only this user
 * can write, which it searches after every real directory (`-idirafter`) and
 * only on the run that needs it. A header added later is found ahead of its
 * stand-in, and the run that asks which of the program's own includes are
 * found (E0972) never sees one. This decides which names may be read so.
 */
class MissingHeaderStandIns {
  /** The start of each directory's name, under the system's temporary one */
  static readonly PREFIX = "cnx-missing-headers-";

  /**
   * Whether every one of `names`, as the compiler lists them, can be read as
   * an empty file. Each must be a relative name with no `..` segment, so its
   * file stays inside the directory. None may be a name `ownText` includes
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
        !name.split(/[\\/]/).includes("..") &&
        !own.has(name),
    );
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
