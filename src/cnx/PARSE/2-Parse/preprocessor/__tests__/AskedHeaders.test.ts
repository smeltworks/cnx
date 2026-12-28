import { describe, expect, it } from "vitest";

import AskedHeaders from "../AskedHeaders";

describe("AskedHeaders.of", () => {
  it("names nothing for a text that asks about no header", () => {
    expect(AskedHeaders.of("#include <stdint.h>\nint x;\n")).toEqual([]);
  });

  it("names a header asked about in brackets and one in quotes", () => {
    const text =
      '#if __has_include(<tbb/tbb.h>) && __has_include ( "opt.h" )\n#endif\n';

    expect(AskedHeaders.of(text)).toEqual([
      { name: "tbb/tbb.h", quoted: false },
      { name: "opt.h", quoted: true },
    ]);
  });

  it("names the header `__has_include_next` asks about", () => {
    expect(AskedHeaders.of("#if __has_include_next(<stdint.h>)\n")).toEqual([
      { name: "stdint.h", quoted: false },
    ]);
  });

  it("names the header asked about in what a macro is defined as", () => {
    const text = "#define USE_TBB __has_include(<tbb/tbb.h>)\n";

    expect(AskedHeaders.of(text)).toEqual([
      { name: "tbb/tbb.h", quoted: false },
    ]);
  });

  // A C library defines it as 0 for a compiler that has none
  it("leaves out a line that defines the operator itself", () => {
    const text =
      "#ifndef __has_include\n # define __has_include(x) 0\n#define __has_include_next(x) 0\n#endif\n";

    expect(AskedHeaders.of(text)).toEqual([]);
  });

  it("does not know what a macro for the name asks about", () => {
    expect(AskedHeaders.of("#define HAS(x) __has_include(x)\n")).toBeNull();
    expect(AskedHeaders.of("#if __has_include(BOARD_HEADER)\n")).toBeNull();
  });

  it("does not take the word for an ask where no parenthesis follows", () => {
    expect(AskedHeaders.of("#endif // __has_include\n")).toEqual([]);
  });
});

describe("AskedHeaders.places", () => {
  it("looks for a header asked about in brackets under each searched directory", () => {
    expect(
      AskedHeaders.places(
        "/src/a.h",
        [{ name: "sdk/opt.h", quoted: false }],
        ["/one", "/two"],
      ),
    ).toEqual(["/one/sdk/opt.h", "/two/sdk/opt.h"]);
  });

  it("looks beside the asking file first for one asked about in quotes", () => {
    expect(
      AskedHeaders.places(
        "/src/a.h",
        [{ name: "opt.h", quoted: true }],
        ["/one"],
      ),
    ).toEqual(["/src/opt.h", "/one/opt.h"]);
  });

  it("looks for each header a file asks about", () => {
    expect(
      AskedHeaders.places(
        "/src/a.h",
        [
          { name: "first.h", quoted: false },
          { name: "second.h", quoted: false },
        ],
        ["/one"],
      ),
    ).toEqual(["/one/first.h", "/one/second.h"]);
  });

  it("names no place for a file that asks about nothing", () => {
    expect(AskedHeaders.places("/src/a.h", [], ["/one"])).toEqual([]);
  });
});
