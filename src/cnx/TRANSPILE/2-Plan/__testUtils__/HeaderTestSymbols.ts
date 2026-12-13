/**
 * Public symbols for the 2.2 tests of what a header names and includes.
 */

import ESourceLanguage from "../../../utils/types/ESourceLanguage";
import TestSourceSpan from "../../../types/__testUtils__/testSourceSpan";
import TestSymbolUtils from "../../../PARSE/3-Declare/cnx/__tests__/testSymbolUtils";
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
      type,
      isConst: false,
      isVolatile: false,
      overflowBehavior: "clamp",
      isAtomic: false,
      isArray: false,
      arrayDimensions: undefined,
    };
  }
}

export default HeaderTestSymbols;
