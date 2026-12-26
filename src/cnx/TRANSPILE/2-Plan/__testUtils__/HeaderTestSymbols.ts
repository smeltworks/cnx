/**
 * Public symbols for the 2.2 tests of what a header names and includes.
 */

import ESourceLanguage from "../../../utils/types/ESourceLanguage";
import TestSourceSpan from "../../../types/__testUtils__/testSourceSpan";
import TestSymbolUtils from "../../../PARSE/3-Declare/cnx/__tests__/testSymbolUtils";
import type IBitmapSymbol from "../../../types/symbols/IBitmapSymbol";
import type IFunctionSymbol from "../../../types/symbols/IFunctionSymbol";
import type IVariableSymbol from "../../../types/symbols/IVariableSymbol";
import type TType from "../../../types/TType";

class HeaderTestSymbols {
  /** A public file-scope variable of `type` */
  static variable(name: string, type: TType): IVariableSymbol {
    return {
      ...TestSymbolUtils.base({
        kind: "variable",
        name,
        scopePath: "",
        sourceFile: "test.cnx",
        span: TestSourceSpan.at(1),
        sourceLanguage: ESourceLanguage.Cnx,
        visibility: "public",
      }),
      nameSpan: TestSourceSpan.at(1),
      type,
      isConst: false,
      isVolatile: false,
      overflowBehavior: "clamp",
      overflowBounds: null,
      isAtomic: false,
      isArray: false,
      arrayDimensions: undefined,
    };
  }

  /** A public bitmap backed by `backingType` */
  static bitmap(name: string, backingType: string): IBitmapSymbol {
    return {
      ...TestSymbolUtils.base({
        kind: "bitmap",
        name,
        scopePath: "",
        sourceFile: "test.cnx",
        span: TestSourceSpan.at(1),
        sourceLanguage: ESourceLanguage.Cnx,
        visibility: "public",
      }),
      backingType,
      bitWidth: 8,
      declaredFieldBits: 8,
      repeatedFields: [],
      fields: new Map(),
    };
  }

  /** A public `u32` function taking one parameter of `parameterType` */
  static function(name: string, parameterType: TType): IFunctionSymbol {
    return {
      ...TestSymbolUtils.base({
        kind: "function",
        name,
        scopePath: "",
        sourceFile: "test.cnx",
        span: TestSourceSpan.at(1),
        sourceLanguage: ESourceLanguage.Cnx,
        visibility: "public",
      }),
      parameters: [
        {
          name: "value",
          emittedName: null,
          nameMoves: [],
          type: parameterType,
          isConst: true,
          overflowBehavior: "clamp",
          overflowBounds: null,
          isArray: false,
        },
      ],
      returnType: { kind: "primitive", primitive: "u32" },
      returnOverflowBehavior: "clamp",
      returnOverflowBounds: null,
    };
  }
}

export default HeaderTestSymbols;
