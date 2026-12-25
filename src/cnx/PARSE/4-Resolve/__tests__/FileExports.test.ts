import { describe, expect, it } from "vitest";

import FileExports from "../FileExports";
import TestSymbolUtils from "../../3-Declare/cnx/__tests__/testSymbolUtils";
import TestSourceSpan from "../../../types/__testUtils__/testSourceSpan";
import type IFunctionSymbol from "../../../types/symbols/IFunctionSymbol";
import type IScopeSymbol from "../../../types/symbols/IScopeSymbol";
import type IVariableSymbol from "../../../types/symbols/IVariableSymbol";
import type TSymbol from "../../../types/symbols/TSymbol";
import type TVisibility from "../../../types/TVisibility";

/**
 * Which declarations a file makes public, decided once by 1.4 Resolve: the
 * rule 2.2 used to apply as `PublicInterface.isHeaderVisible`.
 */
const fn = (
  name: string,
  scopePath = "",
  visibility: TVisibility = "public",
): IFunctionSymbol => ({
  ...TestSymbolUtils.base({ kind: "function", name, scopePath, visibility }),
  parameters: [],
  returnType: { kind: "primitive", primitive: "u32" },
  returnOverflowBehavior: "clamp",
  returnOverflowBounds: null,
});

const variable = (
  name: string,
  visibility: TVisibility = "public",
): IVariableSymbol => ({
  ...TestSymbolUtils.base({ kind: "variable", name, visibility }),
  nameSpan: TestSourceSpan.at(1),
  type: { kind: "primitive", primitive: "u8" },
  isConst: true,
  isVolatile: false,
  overflowBehavior: "clamp",
  overflowBounds: null,
  isAtomic: false,
  isArray: false,
  arrayDimensions: undefined,
});

const scope = (name: string): IScopeSymbol => ({
  ...TestSymbolUtils.base({ kind: "scope", name }),
  members: [],
  functions: [],
  variables: [],
  memberVisibility: new Map(),
  declarationSites: new Set(),
});

const exported = (symbols: TSymbol[]): string[] =>
  FileExports.of(symbols, []).declarations.map(
    (symbol) => symbol.fullyQualifiedCName,
  );

describe("FileExports", () => {
  it("exports a public declaration and not a private one", () => {
    expect(
      exported([variable("SHOWN"), variable("HIDDEN", "private")]),
    ).toEqual(["SHOWN"]);
  });

  it("does not export a scope, which contains declarations rather than being one", () => {
    // Its members are symbols in their own right, and count on their own
    // account: a scope of private members exports nothing.
    expect(
      exported([
        scope("Motor"),
        fn("init", "Motor"),
        fn("step", "Motor", "private"),
      ]),
    ).toEqual(["Motor__init"]);
  });

  it("does not export a main at file scope, which no other file can call (ADR-030)", () => {
    expect(exported([fn("main"), fn("helper")])).toEqual(["helper"]);
  });

  it("exports a scope's main, which is an ordinary callee", () => {
    expect(exported([fn("main", "Sample")])).toEqual(["Sample__main"]);
  });

  it("exports nothing for a file whose only function is main", () => {
    expect(FileExports.of([fn("main")], []).declarations).toEqual([]);
  });

  it("keeps the declarations in collection order", () => {
    expect(exported([fn("second"), variable("FIRST"), fn("third")])).toEqual([
      "second",
      "FIRST",
      "third",
    ]);
  });
});

describe("FileExports: what a file gives a file that includes it (ADR-010)", () => {
  const BASE = [{ path: "/project/base.cnx" }];
  const gives = (symbols: TSymbol[], cnxIncludes = BASE) =>
    FileExports.of(symbols, cnxIncludes).gives;

  it("gives its declarations when it declares something public", () => {
    expect(gives([variable("SHOWN")])).toBe("declarations");
    expect(gives([variable("SHOWN")], [])).toBe("declarations");
  });

  it("gives what it includes when it declares nothing public, has no main and includes a cnx file", () => {
    expect(gives([])).toBe("includes");
    // A relay may declare private things of its own
    expect(gives([scope("Hidden"), variable("LIMIT", "private")])).toBe(
      "includes",
    );
  });

  it("gives nothing when it declares nothing public and includes no cnx file", () => {
    expect(gives([variable("HIDDEN", "private")], [])).toBe("nothing");
    expect(gives([fn("main")], [])).toBe("nothing");
  });

  it("gives nothing when a top-level main makes it a program, whatever it includes", () => {
    expect(gives([fn("main")])).toBe("nothing");
  });

  it("is a relay when its main is a scope's, which is a public declaration", () => {
    expect(gives([fn("main", "Sample")])).toBe("declarations");
  });
});
