import { describe, expect, it, vi } from "vitest";

import AskedHeaders from "../AskedHeaders";
import type IFileSystem from "../../../../types/IFileSystem";

/** A file system that holds `texts` by path and the `others` besides, and counts each read */
function holding(
  texts: Record<string, string>,
  others: readonly string[] = [],
): {
  fs: IFileSystem;
  readFile: ReturnType<typeof vi.fn>;
} {
  const readFile = vi.fn((path: string): string => {
    if (!(path in texts)) throw new Error(`ENOENT: ${path}`);
    return texts[path];
  });
  const exists = (path: string): boolean =>
    path in texts || others.includes(path);
  return { fs: { readFile, exists } as unknown as IFileSystem, readFile };
}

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
    const { fs } = holding({ "/src/a.h": "#if __has_include(<sdk/opt.h>)\n" });

    expect(
      new AskedHeaders(fs).places([["/src/a.h", 1]], ["/one", "/two"]),
    ).toEqual({ there: [], missing: ["/one/sdk/opt.h", "/two/sdk/opt.h"] });
  });

  it("looks beside the asking file first for one asked about in quotes", () => {
    const { fs } = holding({ "/src/a.h": '#if __has_include("opt.h")\n' });

    expect(new AskedHeaders(fs).places([["/src/a.h", 1]], ["/one"])).toEqual({
      there: [],
      missing: ["/src/opt.h", "/one/opt.h"],
    });
  });

  it("tells the places that are there from those that are missing", () => {
    const { fs } = holding({ "/src/a.h": "#if __has_include(<opt.h>)\n" }, [
      "/two/opt.h",
    ]);

    expect(
      new AskedHeaders(fs).places([["/src/a.h", 1]], ["/one", "/two", "/six"]),
    ).toEqual({ there: ["/two/opt.h"], missing: ["/one/opt.h", "/six/opt.h"] });
  });

  it("names a place once though two files ask about it", () => {
    const { fs } = holding({
      "/src/a.h": "#if __has_include(<opt.h>)\n",
      "/src/b.h": "#if __has_include(<opt.h>)\n",
    });

    expect(
      new AskedHeaders(fs).places(
        [
          ["/src/a.h", 1],
          ["/src/b.h", 1],
        ],
        ["/one"],
      ),
    ).toEqual({ there: [], missing: ["/one/opt.h"] });
  });

  it("names no place for files that ask about nothing", () => {
    const { fs } = holding({ "/src/a.h": "int x;\n" });

    expect(new AskedHeaders(fs).places([["/src/a.h", 1]], ["/one"])).toEqual({
      there: [],
      missing: [],
    });
  });

  it("is null when a file asks about a header that is not known", () => {
    const { fs } = holding({
      "/src/a.h": "#if __has_include(<opt.h>)\n",
      "/src/b.h": "#if __has_include(BOARD_HEADER)\n",
    });

    expect(
      new AskedHeaders(fs).places(
        [
          ["/src/a.h", 1],
          ["/src/b.h", 1],
        ],
        ["/one"],
      ),
    ).toBeNull();
  });

  it("is null when a file cannot be read", () => {
    const { fs } = holding({});

    expect(new AskedHeaders(fs).places([["/src/a.h", 1]], ["/one"])).toBeNull();
  });

  it("reads a file once for the mtime it has, and again once it has another", () => {
    const texts = { "/src/a.h": "int x;\n" };
    const { fs, readFile } = holding(texts);
    const asked = new AskedHeaders(fs);
    asked.places([["/src/a.h", 1]], ["/one"]);
    asked.places([["/src/a.h", 1]], ["/one"]);
    expect(readFile).toHaveBeenCalledTimes(1);
    texts["/src/a.h"] = "#if __has_include(<opt.h>)\n";

    expect(asked.places([["/src/a.h", 2]], ["/one"])).toEqual({
      there: [],
      missing: ["/one/opt.h"],
    });
    expect(readFile).toHaveBeenCalledTimes(2);
  });

  it("remembers a file that could not be read for the mtime it had", () => {
    const { fs, readFile } = holding({});
    const asked = new AskedHeaders(fs);
    asked.places([["/src/a.h", 1]], []);

    expect(asked.places([["/src/a.h", 1]], [])).toBeNull();
    expect(readFile).toHaveBeenCalledTimes(1);
  });
});
