/**
 * The text of made-up tests, for the tests of the test runner. Each is as
 * small as a test of its kind can be, and has names that no other has: the
 * tests of a place are one program.
 */
class TestSources {
  /**
   * An executed test: the global main calls `run<name>`.
   *
   * @param returns - what the run function returns: the number of the check
   *   that failed, or 0
   */
  static executed(name: string, returns = 0): string {
    return [
      "// test-execution",
      `u32 run${name}() {`,
      `    return ${returns};`,
      "}",
      "",
    ].join("\n");
  }

  /** A test that is compiled for every target, and not run. */
  static compiled(name: string): string {
    return [
      `u32 only${name}(u32 value) {`,
      "    return value + 1;",
      "}",
      "",
    ].join("\n");
  }

  /** A test that cnx must refuse: it writes to a binding that is read-only. */
  static refused(name: string): string {
    return `// test-error\n${TestSources.wrongWrite(name)}`;
  }

  /** A function that cnx refuses, with no marker that says so. */
  static wrongWrite(name: string): string {
    return [
      `void write${name}() {`,
      `    u8 held${name} <- 1;`,
      `    held${name} <- 2;`,
      "}",
      "",
    ].join("\n");
  }

  /** A test with a `main` of its own, which exits with `returns`. */
  static withMain(returns = 0): string {
    return [
      "// test-execution",
      "i32 main() {",
      `    return ${returns};`,
      "}",
      "",
    ].join("\n");
  }
}

export default TestSources;
