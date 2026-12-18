/** 1.2 `Parse`: the run's cnx files from 1.1, as plain syntax (#1991) */
import { afterEach, assert, describe, expect, it, vi } from "vitest";

import Parse from "../Parse";
import HeaderParser from "../HeaderParser";
import EHeaderLanguage from "../../1-Discover/types/EHeaderLanguage";
import noHeaderServices from "../__testUtils__/noHeaderServices";
import Discover from "../../1-Discover/Discover";
import testSourceGraph from "../../1-Discover/__testUtils__/testSourceGraph";

describe("Parse.sources", () => {
  it("returns each file that parsed, with 1.1's file carried forward", async () => {
    const app = Discover.inMemoryFile(
      "u32 twice(u32 v) { return v * 2; }",
      "/p/app.cnx",
    );
    const graph = testSourceGraph([app]);
    const { sources, errors, discovery } = await Parse.sources(
      graph,
      noHeaderServices,
    );

    expect(errors).toEqual([]);
    expect(discovery.includes).toBe(graph.includes.c);
    expect(discovery.outputs).toBe(graph.outputs.c);
    expect(discovery.anchor).toBe(graph.anchor);
    expect(sources).toHaveLength(1);
    expect(sources[0].file).toBe(app);
    expect(sources[0].syntax.program.declarations).toHaveLength(1);
  });

  it("keeps a file that failed to parse out, and stamps its errors with its path", async () => {
    const bad = Discover.inMemoryFile("u32 f( {", "/p/bad.cnx");
    const { sources, errors } = await Parse.sources(
      testSourceGraph([
        bad,
        Discover.inMemoryFile("void g() { }", "/p/ok.cnx"),
      ]),
      noHeaderServices,
    );

    expect(sources.map((s) => s.file.path)).toEqual(["/p/ok.cnx"]);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.every((e) => e.sourcePath === bad.path)).toBe(true);
  });
});

describe("Parse.recovered", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  /** One slice, as 1.1 hands it over, at a path */
  function recoveredSlice(
    text: string,
    language: EHeaderLanguage,
    ownReading = false,
  ) {
    const recovered = Parse.recovered({
      slices: new Map([
        ["/sys/slice.h", { text, language, directive: null, ownReading }],
      ]),
      macroNames: new Set(),
    });
    assert(recovered?.slices.length === 1);
    return recovered.slices[0];
  }

  it("parses a C slice once, and that parse is its parse as C (#2745)", () => {
    const parseC = vi.spyOn(HeaderParser, "parseC");
    const slice = recoveredSlice("int f(void);", EHeaderLanguage.C);

    expect(parseC).toHaveBeenCalledTimes(1);
    assert(slice.parsed?.language === EHeaderLanguage.C);
    expect(slice.asC).toBe(slice.parsed.syntax);
    expect(slice.asC?.declarations).toHaveLength(1);
  });

  it("parses a C++ slice as C++, and apart from that as C", () => {
    const parseC = vi.spyOn(HeaderParser, "parseC");
    const parseCpp = vi.spyOn(HeaderParser, "parseCpp");
    const slice = recoveredSlice("int g(void);", EHeaderLanguage.Cpp);

    expect(parseCpp).toHaveBeenCalledTimes(1);
    expect(parseC).toHaveBeenCalledTimes(1);
    expect(slice.parsed?.language).toBe(EHeaderLanguage.Cpp);
    expect(slice.asC?.declarations).toHaveLength(1);
  });

  it("parses a slice of a file 1.2 also read on its own as C alone", () => {
    const parseC = vi.spyOn(HeaderParser, "parseC");
    const slice = recoveredSlice("int h(void);", EHeaderLanguage.C, true);

    expect(slice.parsed).toBeNull();
    expect(parseC).toHaveBeenCalledTimes(1);
    expect(slice.asC?.declarations).toHaveLength(1);
  });
});
