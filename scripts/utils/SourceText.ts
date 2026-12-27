/** What a text search over C, C++ or TypeScript sources needs. */
class SourceText {
  /**
   * `source` without its comments.
   *
   * One pass finds both kinds, because either can hold what starts the other:
   * `// src/*.c` starts no block. A string is not recognized, so a `//` in one
   * counts as a comment.
   */
  static withoutComments(source: string): string {
    return source.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, "");
  }
}

export default SourceText;
