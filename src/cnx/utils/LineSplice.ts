/**
 * What GCC and Clang skip between a backslash and the end of its line; GCC
 * skips a NUL too. A no-break space is none of these, so `trim` does not
 * answer this question.
 */
const BLANKS = " \t\f\v\0";

/**
 * Where C joins a line to the next, before it reads a comment or a directive
 * (C11 5.1.1.2, phase 2). The standard asks for the newline directly after the
 * backslash; both compilers join the lines across blanks as well.
 */
class LineSplice {
  /** Whether C joins the next line to `line`, a text without its newline */
  static ends(line: string): boolean {
    let end = line.length;
    while (end > 0 && BLANKS.includes(line[end - 1])) end--;
    return line[end - 1] === "\\";
  }

  /**
   * How long the splice at `index` is, from its backslash to its newline, or
   * 0 where there is none
   */
  static lengthAt(text: string, index: number): number {
    if (text[index] !== "\\") return 0;
    let end = index + 1;
    while (end < text.length && BLANKS.includes(text[end])) end++;
    if (text.startsWith("\r\n", end)) end++;
    return text[end] === "\n" ? end + 1 - index : 0;
  }

  /** `text` with each line C joins to the next joined to it */
  static joined(text: string): string {
    let joined = "";
    let index = 0;
    while (index < text.length) {
      const length = LineSplice.lengthAt(text, index);
      if (length === 0) joined += text[index];
      index += Math.max(length, 1);
    }
    return joined;
  }
}

export default LineSplice;
