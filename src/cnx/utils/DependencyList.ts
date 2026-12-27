/**
 * The list of the files that a compiler read for a file, as `-M`, `-MD` and
 * their kind write it: a make rule, `target: name name ...`.
 */
class DependencyList {
  /**
   * The names after the target, unescaped: a backslash and a line end go on
   * to the next line, `\ ` is a space and `\#` a `#` in a path, and `$$` is a
   * `$`.
   *
   * @param target - what `-MT` named. A text that is no list for it has no
   *   names.
   */
  static namesOf(text: string, target: string): string[] {
    const body = text.replaceAll(/\\\r?\n/g, " ").trim();
    if (!body.startsWith(`${target}:`)) return [];
    return body
      .slice(target.length + 1)
      .trim()
      .split(/(?<!\\)\s+/)
      .filter((path) => path !== "")
      .map((path) =>
        path
          .replaceAll(String.raw`\ `, " ")
          .replaceAll(String.raw`\#`, "#")
          .replaceAll("$$", "$"),
      );
  }
}

export default DependencyList;
