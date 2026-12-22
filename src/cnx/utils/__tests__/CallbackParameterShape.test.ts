import { describe, it, expect } from "vitest";
import CallbackParameterShape from "../CallbackParameterShape";
import SymbolTable from "../../PARSE/3-Declare/SymbolTable";
import TTypeUtils from "../TTypeUtils";
import createMockSymbols from "../../types/__testUtils__/codeGenSymbolsHelpers";
import TestSymbolUtils from "../../PARSE/3-Declare/cnx/__tests__/testSymbolUtils";
import TestSourceSpan from "../../types/__testUtils__/testSourceSpan";
import ESourceLanguage from "../types/ESourceLanguage";
import type IFunctionSymbol from "../../types/symbols/IFunctionSymbol";
import type TType from "../../types/TType";

describe("CallbackParameterShape typedef names", () => {
  it("decodes the function a typedef name names, as the encoder spells it", () => {
    const typedef = CallbackParameterShape.typedefName("Timer_tick");
    expect(CallbackParameterShape.functionOfTypedef(typedef)).toBe(
      "Timer_tick",
    );
  });

  it("decodes nothing from a name the encoder never spells", () => {
    expect(CallbackParameterShape.functionOfTypedef("uint8_t")).toBeNull();
  });
});

describe("CallbackParameterShape return types", () => {
  const facts = {
    program: null,
    symbols: createMockSymbols(),
    symbolTable: new SymbolTable(),
  };

  function returning(returnType: TType): IFunctionSymbol {
    return {
      ...TestSymbolUtils.base({
        kind: "function",
        name: "pick",
        scopePath: "",
        sourceFile: "main.cnx",
        span: TestSourceSpan.at(1),
        sourceLanguage: ESourceLanguage.Cnx,
        visibility: "public",
      }),
      parameters: [],
      returnType,
      returnOverflowBehavior: "clamp",
      returnOverflowBounds: null,
      visibility: "public",
    };
  }

  it("writes a returned callback type as its _fp typedef (#1945)", () => {
    const pick = returning(TTypeUtils.createCallback("tickSource"));
    expect(CallbackParameterShape.returnType(pick, facts)).toBe(
      "tickSource_fp",
    );
  });

  it("writes any other return type as its C type", () => {
    const pick = returning(TTypeUtils.createPrimitive("u32"));
    expect(CallbackParameterShape.returnType(pick, facts)).toBe("uint32_t");
  });
});
