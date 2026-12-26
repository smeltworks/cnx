import { describe, it, expect } from "vitest";
import CallbackParameterShape from "../CallbackParameterShape";
import SymbolTable from "../../PARSE/3-Declare/SymbolTable";
import TTypeUtils from "../TTypeUtils";
import createMockSymbols from "../../types/__testUtils__/codeGenSymbolsHelpers";
import TestSymbolUtils from "../../PARSE/3-Declare/cnx/__tests__/testSymbolUtils";
import TestSourceSpan from "../../types/__testUtils__/testSourceSpan";
import ESourceLanguage from "../types/ESourceLanguage";
import type IFunctionSymbol from "../../types/symbols/IFunctionSymbol";
import type IParameterInfo from "../../types/symbols/IParameterInfo";
import type IProgram from "../../types/IProgram";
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

const facts = {
  program: null,
  symbols: createMockSymbols(),
  symbolTable: new SymbolTable(),
};

/** `pick`, a function of file scope with no parameter */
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

describe("CallbackParameterShape return types", () => {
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

/**
 * ADR-006, ADR-029: a pointer to a function is a value, and a `mut` parameter
 * of one is the caller's variable, as a `mut` scalar is
 */
describe("CallbackParameterShape parameters of a function type", () => {
  /** The `_fp` typedef's parameters for a function that takes `parameter` */
  const written = (parameter: Partial<IParameterInfo>, isCppMode: boolean) => {
    const pick: IFunctionSymbol = {
      ...returning(TTypeUtils.createPrimitive("void")),
      parameters: [
        {
          name: "handler",
          emittedName: "handler",
          nameMoves: [],
          type: TTypeUtils.createCallback("tick"),
          isConst: true,
          overflowBehavior: "clamp",
          overflowBounds: null,
          isArray: false,
          ...parameter,
        },
      ],
    };
    const program = {
      symbolByCName: () => pick,
      passByValueParams: () => new Map<string, ReadonlySet<string>>(),
      knownEnums: () => new Set<string>(),
    } as unknown as IProgram;
    return CallbackParameterShape.functionType(
      pick,
      { ...facts, program },
      isCppMode,
    ).parameters;
  };

  it.each([
    ["a read-only one", {}, "(tick_fp)", "(tick_fp)"],
    ["a `mut` one", { isConst: false }, "(tick_fp*)", "(tick_fp&)"],
    [
      "a read-only array of them",
      { isArray: true, arrayDimensions: [2] },
      "(const tick_fp handler[2])",
      "(const tick_fp handler[2])",
    ],
    [
      "a `mut` array of them",
      { isConst: false, isArray: true, arrayDimensions: [2] },
      "(tick_fp handler[2])",
      "(tick_fp handler[2])",
    ],
  ] as const)("takes %s", (_case, parameter, inC, inCpp) => {
    expect(written(parameter, false)).toBe(inC);
    expect(written(parameter, true)).toBe(inCpp);
  });
});
