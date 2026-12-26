/** 1.4 `Resolve`: the program, with 1.3's files carried on to 2.1 (#1991) */
import { describe, expect, it } from "vitest";

import Resolve from "../Resolve";
import Discover from "../../1-Discover/Discover";
import Parse from "../../2-Parse/Parse";
import noHeaderServices from "../../2-Parse/__testUtils__/noHeaderServices";
import Declare from "../../3-Declare/Declare";
import testSourceGraph from "../../1-Discover/__testUtils__/testSourceGraph";
import TestSourceSpan from "../../../types/__testUtils__/testSourceSpan";
import ESourceLanguage from "../../../utils/types/ESourceLanguage";

describe("Resolve.program", () => {
  it("resolves the declared files and carries them on", async () => {
    const declared = Declare.sources(
      await Parse.sources(
        testSourceGraph([
          Discover.inMemoryFile("u32 counter <- 0;", "/p/a.cnx"),
        ]),
        noHeaderServices,
      ),
    );
    const resolved = Resolve.program(declared);

    expect(resolved.sources).toBe(declared.declared);
    expect(resolved.discovery).toBe(declared.discovery);
    expect(resolved.program.symbolTable().getSymbol("counter")?.name).toBe(
      "counter",
    );
  });

  it("types each file's header macros from 1.1's dump (#1688)", async () => {
    const graph = {
      ...testSourceGraph([Discover.inMemoryFile("u32 a <- 0;", "/p/a.cnx")]),
      headerMacroDumps: new Map([
        [
          "/p/a.cnx",
          {
            dump: "#define SCALE_F 2.5f",
            headerFiles: new Set<string>(),
            redefinedNames: new Set<string>(),
            complete: false,
            expandedNames: new Map(),
          },
        ],
      ]),
    };
    const parsed = await Parse.sources(graph, noHeaderServices);
    const resolved = Resolve.program(
      Declare.sources({
        ...parsed,
        // #1713: 1.2 takes the dump with the target's compiler
        discovery: {
          ...parsed.discovery,
          headerMacroDumps: graph.headerMacroDumps,
        },
      }),
    );

    expect(resolved.program.headerMacro("/p/a.cnx", "SCALE_F")).not.toBeNull();
    expect(resolved.program.headerMacrosUnread("/p/a.cnx")).toBe(true);
    expect(resolved.program.headerMacrosUnread("/p/b.cnx")).toBe(false);
  });

  it("gives each file only its own C includes' macros (#1881)", async () => {
    const own = (dump: string) => ({
      dump,
      headerFiles: new Set<string>(),
      redefinedNames: new Set<string>(),
      complete: true,
      expandedNames: new Map(),
    });
    const headerMacroDumps = new Map([
      ["/p/a.cnx", own("#define OWN 1\n#define NESTED 2")],
      ["/p/b.cnx", own("#define OTHER 3")],
    ]);
    const graph = {
      ...testSourceGraph([
        Discover.inMemoryFile("u32 a <- 0;", "/p/a.cnx"),
        Discover.inMemoryFile("u32 b <- 0;", "/p/b.cnx"),
      ]),
      headerMacroDumps,
    };
    const parsed = await Parse.sources(graph, noHeaderServices);
    const { program } = Resolve.program(
      Declare.sources({
        ...parsed,
        discovery: { ...parsed.discovery, headerMacroDumps },
      }),
    );

    expect(program.headerMacro("/p/a.cnx", "NESTED")).not.toBeNull();
    expect(program.seesHeaderMacro("/p/a.cnx", "OWN")).toBe(true);
    expect(program.seesHeaderMacro("/p/a.cnx", "OTHER")).toBe(false);
    expect(program.hidesHeaderName("/p/a.cnx", "OTHER")).toBe(true);
    expect(program.hidesHeaderName("/p/b.cnx", "OTHER")).toBe(false);
  });

  describe("what a macro makes of a count (E0982)", () => {
    /** The program of two files, the first with these macros, and one header */
    const programOf = async (dump: string, complete: boolean) => {
      const graph = {
        ...testSourceGraph([
          Discover.inMemoryFile("u32 a <- 0;", "/p/a.cnx"),
          Discover.inMemoryFile("u32 b <- 0;", "/p/b.cnx"),
        ]),
        headerTexts: new Map([
          ["/p/api.h", "#define TAIL , int second\n#undef TAIL"],
        ]),
      };
      const parsed = await Parse.sources(graph, noHeaderServices);
      const headerMacroDumps = new Map([
        [
          "/p/a.cnx",
          {
            dump,
            headerFiles: new Set<string>(),
            redefinedNames: new Set<string>(),
            complete,
            expandedNames: new Map(),
          },
        ],
      ]);
      return Resolve.program(
        Declare.sources({
          ...parsed,
          discovery: { ...parsed.discovery, headerMacroDumps },
        }),
      ).program;
    };

    it("an argument's, by the calling file's macros", async () => {
      const program = await programOf("#define PAIR 1, 2", true);
      expect(program.macroSplitsArgument("/p/a.cnx", "PAIR")).toBe(true);
      expect(program.macroSplitsArgument("/p/b.cnx", "PAIR")).toBe(false);
    });

    it("a header list's, by every macro of the run's headers", async () => {
      const program = await programOf("#define SYSTEM_TAIL , int third", true);
      expect(program.macroSplitsList("int first TAIL")).toBe(true);
      expect(program.macroSplitsList("int first SYSTEM_TAIL")).toBe(true);
      expect(program.macroSplitsList("int first, int second")).toBe(false);
    });

    it("any list's, where one file's macros were not all read", async () => {
      const program = await programOf("", false);
      expect(program.macroSplitsList("int first, int second")).toBe(true);
    });
  });

  it("reads a header's macro width and dimension through its including files' macros (#2510)", async () => {
    const headerMacroDumps = new Map([
      [
        "/p/a.cnx",
        {
          dump: "#define SENSOR_COUNT 3\n#define WIDE 5\n#define N 8",
          headerFiles: new Set(["/p/cfg.h"]),
          redefinedNames: new Set<string>(),
          complete: true,
          expandedNames: new Map(),
        },
      ],
    ]);
    const graph = {
      ...testSourceGraph([Discover.inMemoryFile("u32 a <- 0;", "/p/a.cnx")]),
      headerMacroDumps,
    };
    const parsed = await Parse.sources(graph, noHeaderServices);
    const declared = Declare.sources({
      ...parsed,
      discovery: { ...parsed.discovery, headerMacroDumps },
    });
    const header = {
      sourceFile: "/p/cfg.h",
      span: TestSourceSpan.at(1),
      sourceLanguage: ESourceLanguage.C,
      visibility: "public",
    } as const;
    const table = declared.symbolTable;
    table.addCSymbol({
      ...header,
      kind: "variable",
      name: "table",
      type: "uint8_t",
      arrayDimensions: ["SENSOR_COUNT"],
    });
    // an enumerator named N: C may read it, not the macro, so N stays unread
    table.addCSymbol({
      ...header,
      kind: "enum_member",
      name: "N",
      value: 3,
      parent: "Count",
    });
    table.addCSymbol({
      ...header,
      kind: "variable",
      name: "shadowed",
      type: "uint8_t",
      arrayDimensions: ["N"],
    });
    table.addCSymbol({
      ...header,
      kind: "struct",
      name: "Reg",
      isUnion: false,
    });
    table.addStructField(
      "Reg",
      "mode",
      "uint32_t",
      undefined,
      "WIDE",
      "/p/cfg.h",
    );
    Resolve.program(declared);

    const dims = (name: string) => {
      const symbol = table.getCSymbol(name);
      return symbol?.kind === "variable" ? symbol.arrayDimensions : undefined;
    };
    expect(dims("table")).toEqual([3]);
    expect(dims("shadowed")).toEqual(["N"]);
    expect(table.getStructFields("Reg")?.get("mode")?.bitWidth).toBe(5);
  });

  it("stops a reading only on names of the headers its own unit opened (#2510 review)", async () => {
    const headerMacroDumps = new Map([
      [
        "/p/a.cnx",
        {
          dump: "#define WIDTH 3\n#define DEPTH 4\n#define SPAN 5\n#define word_t 2",
          headerFiles: new Set(["/p/cfg.h"]),
          redefinedNames: new Set<string>(),
          complete: true,
          expandedNames: new Map(),
        },
      ],
      [
        "/p/b.cnx",
        {
          dump: "#define DEPTH 9",
          headerFiles: new Set(["/p/other.h"]),
          redefinedNames: new Set<string>(),
          complete: true,
          expandedNames: new Map(),
        },
      ],
    ]);
    const graph = {
      ...testSourceGraph([
        Discover.inMemoryFile("u32 a <- 0;", "/p/a.cnx"),
        Discover.inMemoryFile("u32 b <- 0;", "/p/b.cnx"),
      ]),
      headerMacroDumps,
    };
    const parsed = await Parse.sources(graph, noHeaderServices);
    const declared = Declare.sources({
      ...parsed,
      discovery: { ...parsed.discovery, headerMacroDumps },
    });
    const at = (sourceFile: string) =>
      ({
        sourceFile,
        span: TestSourceSpan.at(1),
        sourceLanguage: ESourceLanguage.C,
        visibility: "public",
      }) as const;
    const table = declared.symbolTable;
    for (const [name, text] of [
      ["wide", "WIDTH"],
      ["deep", "DEPTH"],
      ["spanned", "SPAN"],
      ["cast", "(word_t)+3"],
    ]) {
      table.addCSymbol({
        ...at("/p/cfg.h"),
        kind: "variable",
        name,
        type: "uint8_t",
        arrayDimensions: [text],
      });
    }
    // only b.cnx's compile opens other.h: its WIDTH, its `#undef DEPTH` and
    // the DEPTH it then defines are another unit's, and C never reads them
    // where cfg.h is read
    table.addCSymbol({
      ...at("/p/other.h"),
      kind: "enum_member",
      name: "WIDTH",
      value: 9,
      parent: "Other",
    });
    table.markUndefinedMacros("/p/other.h", ["DEPTH"]);
    // no compile is known to have opened unplaced.h, so its SPAN still stops
    table.addCSymbol({
      ...at("/p/unplaced.h"),
      kind: "enum_member",
      name: "SPAN",
      value: 9,
      parent: "Loose",
    });
    // cfg.h's own typedef: C read `(word_t)+3` as a cast, 3, not `(2)+3`
    table.addCSymbol({
      ...at("/p/cfg.h"),
      kind: "type",
      name: "word_t",
      type: "uint32_t",
    });
    Resolve.program(declared);

    const dims = (name: string) => {
      const symbol = table.getCSymbol(name);
      return symbol?.kind === "variable" ? symbol.arrayDimensions : undefined;
    };
    expect(dims("cast")).toEqual(["(word_t)+3"]);
    expect(dims("wide")).toEqual([3]);
    expect(dims("deep")).toEqual([4]);
    expect(dims("spanned")).toEqual(["SPAN"]);
  });
});
