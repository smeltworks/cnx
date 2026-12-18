import { describe, expect, it } from "vitest";

import AsIncludedUnit from "../AsIncludedUnit";
import type IPreprocessOptions from "../types/IPreprocessOptions";

/** A preprocessor that records each string it is handed */
function recording(): {
  calls: [string, string, IPreprocessOptions | undefined][];
  preprocessor: Parameters<typeof AsIncludedUnit.read>[0];
} {
  const calls: [string, string, IPreprocessOptions | undefined][] = [];
  return {
    calls,
    preprocessor: {
      preprocessString: async (content, filename, options) => {
        calls.push([content, filename, options]);
        return { content: "int x;\n", success: true, originalFile: filename };
      },
    },
  };
}

describe("AsIncludedUnit", () => {
  it("reads a header asked to be read as included through a one-line unit that includes it", async () => {
    const compiler = recording();

    const result = await AsIncludedUnit.read(
      compiler.preprocessor,
      "/proj/include/lib.h",
      {
        asIncluded: true,
        includePaths: ["/proj/vendor"],
        defines: { FEATURE: "1" },
      },
    );

    expect(compiler.calls).toEqual([
      [
        '#include "/proj/include/lib.h"\n',
        "cnx-include.h",
        {
          asIncluded: undefined,
          includePaths: ["/proj/vendor", "/proj/include"],
          defines: { FEATURE: "1" },
        },
      ],
    ]);
    expect(result).toEqual({
      content: "int x;\n",
      success: true,
      originalFile: "/proj/include/lib.h",
    });
  });

  it("names the unit by the header's own extension", async () => {
    const compiler = recording();

    await AsIncludedUnit.read(compiler.preprocessor, "/proj/include/lib.hpp", {
      asIncluded: true,
    });

    expect(compiler.calls.map((call) => call[1])).toEqual(["cnx-include.hpp"]);
  });

  it("reads a header as the main file when that is what is asked", async () => {
    const compiler = recording();

    const unasked = await AsIncludedUnit.read(
      compiler.preprocessor,
      "/proj/include/lib.h",
      {},
    );
    const declined = await AsIncludedUnit.read(
      compiler.preprocessor,
      "/proj/include/lib.h",
      { asIncluded: false },
    );

    expect([unasked, declined, compiler.calls]).toEqual([null, null, []]);
  });

  it("reads a header as the main file when a quoted include cannot spell its path", async () => {
    const compiler = recording();

    const result = await AsIncludedUnit.read(
      compiler.preprocessor,
      '/proj/odd"dir/lib.h',
      { asIncluded: true },
    );

    expect([result, compiler.calls]).toEqual([null, []]);
  });
});
