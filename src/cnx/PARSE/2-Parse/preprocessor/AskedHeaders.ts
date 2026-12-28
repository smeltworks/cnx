import { dirname, resolve } from "node:path";

import type IAskedHeader from "./types/IAskedHeader";

const OPERATOR = "__has_include";
/**
 * `__has_include` or `__has_include_next`, its parenthesis, and the header it
 * names outright as `<name>` or `"name"`. Neither group holds anything when
 * what follows is something else: a macro for the name.
 */
const ASK = /__has_include(?:_next)?\s*\(\s*(?:<([^>\n]+)>|"([^"\n]+)")?/g;
/** A line that defines the operator itself, as a C library does for a compiler that has none */
const DEFINES_IT = /^[ \t]*#[ \t]*define[ \t]+__has_include.*$/gm;

/**
 * The headers a file asks a compiler about with `__has_include`.
 *
 * What a run prints depends on whether each exists, and the run names none of
 * them: a header that is asked about and not there leaves no line in what the
 * run prints. So what the run read is asked again, from its text, and a kept
 * run is true only while each place such a header would be found is as it
 * was. This says what is asked and where; the compiler run, which reads the
 * files, looks.
 */
class AskedHeaders {
  /**
   * What `text` asks about; null when it asks without naming a header
   * outright, so that what it asks about is not known. The text is read as it
   * is written: an ask inside a comment, or in a branch the compiler skips,
   * counts as one.
   */
  static of(text: string): readonly IAskedHeader[] | null {
    if (!text.includes(OPERATOR)) return [];
    const asked: IAskedHeader[] = [];
    for (const [, angled, quoted] of text
      .replaceAll(DEFINES_IT, "")
      .matchAll(ASK)) {
      const name = angled ?? quoted;
      if (name === undefined) return null;
      asked.push({ name, quoted: quoted !== undefined });
    }
    return asked;
  }

  /**
   * Every place where a header that `file` asks about would be found: its
   * name under each directory of `search`, and beside `file` when it is asked
   * for in quotes. Whether each exists is what the asks answered with,
   * whichever of them the compiler looked in.
   */
  static places(
    file: string,
    asked: readonly IAskedHeader[],
    search: readonly string[],
  ): string[] {
    return asked.flatMap(({ name, quoted }) =>
      (quoted ? [dirname(file), ...search] : search).map((directory) =>
        resolve(directory, name),
      ),
    );
  }
}

export default AskedHeaders;
