import { describe, expect, it } from "vitest";

import FileExports from "../FileExports";
import TestSymbolUtils from "../../3-Declare/cnx/__tests__/testSymbolUtils";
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
});

const variable = (
  name: string,
  visibility: TVisibility = "public",
): IVariableSymbol => ({
  ...TestSymbolUtils.base({ kind: "variable", name, visibility }),
  type: { kind: "primitive", primitive: "u8" },
  isConst: true,
  isVolatile: false,
  overflowBehavior: "clamp",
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
  FileExports.of(symbols).declarations.map(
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
    expect(FileExports.of([fn("main")]).declarations).toEqual([]);
  });

  it("keeps the declarations in collection order", () => {
    expect(exported([fn("second"), variable("FIRST"), fn("third")])).toEqual([
      "second",
      "FIRST",
      "third",
    ]);
  });
});
