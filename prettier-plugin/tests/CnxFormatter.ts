import * as path from "node:path";

import * as prettier from "prettier";

const pluginPath = path.resolve(__dirname, "../dist/index.js");

/** The built plugin, as Prettier loads it for a `.cnx` file. */
class CnxFormatter {
  static format(code: string): Promise<string> {
    return prettier.format(code, {
      parser: "cnx",
      plugins: [pluginPath],
      tabWidth: 4,
    });
  }

  /**
   * `code` is laid out as `expected`, and formatting that again leaves it alone.
   *
   * The two may differ in nothing but whitespace, which is all a formatter may
   * change.
   */
  static async expectLayout(code: string, expected: string): Promise<void> {
    expect(expected.replace(/\s+/g, "")).toBe(code.replace(/\s+/g, ""));
    expect(await CnxFormatter.format(code)).toBe(expected);
    expect(await CnxFormatter.format(expected)).toBe(expected);
  }
}

export default CnxFormatter;
