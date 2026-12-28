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

  it("does not read what a comment holds", () => {
    const text =
      "#endif // __has_include(BOARD_HEADER)\n/* uses\n __has_include(x) */\n";

    expect(AskedHeaders.of(text)).toEqual([]);
  });

  it("does not take asking whether the compiler has the operator for an ask", () => {
    const text =
      "#ifdef __has_include\n#if defined(__has_include) && !defined __has_include_next\n#undef __has_include\n#elifndef __has_include\n#endif\n";

    expect(AskedHeaders.of(text)).toEqual([]);
  });

  it("does not read the words of a message", () => {
    const text =
      "#warning File not defined because __has_include(FS.h)\n # error needs __has_include\n";

    expect(AskedHeaders.of(text)).toEqual([]);
  });

  it("takes a comment between the tokens of an ask for a blank", () => {
    const text =
      "#if __has_include /* the */ ( /* optional SDK */ <sdk/opt.h>)\n";

    expect(AskedHeaders.of(text)).toEqual([
      { name: "sdk/opt.h", quoted: false },
    ]);
  });

  it("takes a comment to its first end", () => {
    const text = "#if __has_include(/* a * b **/<a.h>) /* c */ && X */\n";

    expect(AskedHeaders.of(text)).toEqual([{ name: "a.h", quoted: false }]);
  });

  // Read in every way they could be told apart, 30 take seconds and 60 never end
  it("reads a row of comments once", () => {
    const text = `#if __has_include ${"/* a */".repeat(30)} BOARD_HEADER\n`;
    const start = performance.now();

    expect(AskedHeaders.of(text)).toBeNull();
    expect(performance.now() - start).toBeLessThan(1000);
  });

  it("reads lines joined by a backslash as one", () => {
    const text =
      '#if __has_include( \\\n  <sdk/opt.h>) && __has_\\\r\ninclude("b.h")\n#define __has_include(x) \\\n  0\n';

    expect(AskedHeaders.of(text)).toEqual([
      { name: "sdk/opt.h", quoted: false },
      { name: "b.h", quoted: true },
    ]);
  });

  it("reads the operator's name though a backslash breaks it over two lines", () => {
    expect(AskedHeaders.of("#if __has_\\\ninclude(<a.h>)\n")).toEqual([
      { name: "a.h", quoted: false },
    ]);
  });

  it("takes a header's name whole, though it holds what begins a comment", () => {
    const text =
      '#if __has_include(<a//b.h>) && __has_include("c/*d.h") && __has_include(<e.h>)\n';

    expect(AskedHeaders.of(text)).toEqual([
      { name: "a//b.h", quoted: false },
      { name: "c/*d.h", quoted: true },
      { name: "e.h", quoted: false },
    ]);
  });

  it("does not take what a string holds for the beginning of a comment", () => {
    const text =
      'const char *open = "/*", *link = "http://x"; int a = __has_include(<a.h>);\n/* later */\n';

    expect(AskedHeaders.of(text)).toEqual([{ name: "a.h", quoted: false }]);
  });

  it("reads past a string that names nothing of the operator", () => {
    const text = '#include "plain.h"\n#if __has_include(<a.h>)\n';

    expect(AskedHeaders.of(text)).toEqual([{ name: "a.h", quoted: false }]);
  });

  // Devin, #2884: the name `optional_header_defined` is one token, and no `defined`
  it("names the header asked about in a macro whose name ends as `defined` does", () => {
    const text =
      '#define optional_header_defined __has_include("opt.h")\n#define not_ifdef __has_include(<b.h>)\n';

    expect(AskedHeaders.of(text)).toEqual([
      { name: "opt.h", quoted: true },
      { name: "b.h", quoted: false },
    ]);
  });

  // Devin, #2884: what a raw string holds is no code, its newlines included
  it("does not take what a raw string holds for the beginning of a comment", () => {
    const text =
      'const char *open = R"tag(\n/* never closed\n)tag";\n#if __has_include("opt.h")\n#endif\n/* a comment */\n';

    expect(AskedHeaders.of(text)).toEqual([{ name: "opt.h", quoted: true }]);
  });

  // Devin, #2884: the quote in `'"'` begins no string
  it("does not take the quote in a character constant for the beginning of a string", () => {
    const text =
      'char quote = \'"\'; const char *open = "/*";\n#if __has_include(<a.h>)\n#endif\n/* a comment */\n';

    expect(AskedHeaders.of(text)).toEqual([{ name: "a.h", quoted: false }]);
  });

  it("does not take the mark that parts a number's digits for the beginning of a character constant", () => {
    const text = "#if 1'000 > 5 && __has_include(<a.h>) && 2'000 > 5\n";

    expect(AskedHeaders.of(text)).toEqual([{ name: "a.h", quoted: false }]);
  });

  it("does not know what the operator's name in a number is for", () => {
    expect(AskedHeaders.of("#if 1__has_include\n")).toBeNull();
  });

  it("does not know what a macro for the operator asks about", () => {
    expect(
      AskedHeaders.of("#define HAS __has_include\n#if HAS(<a.h>)\n"),
    ).toBeNull();
  });

  it("does not know what the operator's name in a string is for", () => {
    expect(
      AskedHeaders.of('#define NAME "__has_include"\n#include "plain.h"\n'),
    ).toBeNull();
  });

  it("does not know what a whole ask in a string is for", () => {
    expect(
      AskedHeaders.of('const char *words = "__has_include(<a.h>)";\n'),
    ).toBeNull();
  });

  it("takes a header's name whole, though it holds the operator's name", () => {
    expect(AskedHeaders.of('#if __has_include("my__has_include.h")\n')).toEqual(
      [{ name: "my__has_include.h", quoted: true }],
    );
  });

  it("takes a comment between two words for a blank, and not for nothing", () => {
    expect(AskedHeaders.of('#if/* why */__has_include("a.h")\n')).toEqual([
      { name: "a.h", quoted: true },
    ]);
  });

  it("finds the comment after a number whose digits are parted, though the comment holds the mark", () => {
    const text = "int big = 1'000; /* it's how __has_include( reads */\n";

    expect(AskedHeaders.of(text)).toEqual([]);
  });

  it("reads a character constant whole, though a quote in it would begin a string", () => {
    const text =
      "char a = '\"'; int b = __has_include(<a.h>); char c = '\"';\n";

    expect(AskedHeaders.of(text)).toEqual([{ name: "a.h", quoted: false }]);
  });

  it("reads a raw string whole, though a quote in it would end a plain one", () => {
    const text =
      'const char *raw = R"x(")x"; int b = __has_include(<a.h>); const char *plain = "tail";\n';

    expect(AskedHeaders.of(text)).toEqual([{ name: "a.h", quoted: false }]);
  });

  // `MAKER` is one name, so the string after it is a plain one that ends at
  // its second quote, and the comment after that is a comment
  it("begins no raw string at the last letter of a name", () => {
    const text = '#define MAKER\nMAKER"(" /* )" */ __has_include("a.h")\n';

    expect(AskedHeaders.of(text)).toEqual([{ name: "a.h", quoted: true }]);
  });

  it("takes a header included in brackets whole, though its name holds what begins a comment", () => {
    const text = '#include <sys/*.h>\n#if __has_include("a.h") /* x */\n';

    expect(AskedHeaders.of(text)).toEqual([{ name: "a.h", quoted: true }]);
  });

  it("reads a comment that never ends as what it holds", () => {
    expect(AskedHeaders.of("/* __has_include(BOARD_HEADER)\n")).toBeNull();
  });

  it("takes the operator's name only as a whole word", () => {
    const text =
      "#if my__has_include(X) || __has_include_next_one(X) || __has_include2(X)\n";

    expect(AskedHeaders.of(text)).toEqual([]);
  });
});

describe("AskedHeaders.inArguments", () => {
  it("is true for a command that defines a macro which asks", () => {
    expect(
      AskedHeaders.inArguments([
        "-I",
        "inc",
        "-D",
        "HAS_OPT=__has_include(<opt.h>)",
      ]),
    ).toBe(true);
  });

  it("is false for a command that names the operator nowhere", () => {
    expect(
      AskedHeaders.inArguments(["-I", "inc", "-D", "HAS_OPT=1", "main.c"]),
    ).toBe(false);
  });
});

describe("AskedHeaders.places", () => {
  it("looks for a header asked about in brackets under each searched directory, and beside no file", () => {
    expect(
      AskedHeaders.places(
        [{ name: "sdk/opt.h", quoted: false }],
        ["/src"],
        ["/one", "/two"],
      ),
    ).toEqual(["/one/sdk/opt.h", "/two/sdk/opt.h"]);
  });

  // A macro that holds the ask is answered beside whichever file uses it
  it("looks beside every file the run read first for one asked about in quotes", () => {
    expect(
      AskedHeaders.places(
        [{ name: "opt.h", quoted: true }],
        ["/src", "/src/inc"],
        ["/one"],
      ),
    ).toEqual(["/src/opt.h", "/src/inc/opt.h", "/one/opt.h"]);
  });

  it("looks for each header asked about", () => {
    expect(
      AskedHeaders.places(
        [
          { name: "first.h", quoted: false },
          { name: "second.h", quoted: false },
        ],
        [],
        ["/one"],
      ),
    ).toEqual(["/one/first.h", "/one/second.h"]);
  });

  it("names no place where nothing is asked about", () => {
    expect(AskedHeaders.places([], ["/src"], ["/one"])).toEqual([]);
  });
});
