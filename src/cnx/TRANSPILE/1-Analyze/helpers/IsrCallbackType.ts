import type IFunctionSymbol from "../../../types/symbols/IFunctionSymbol";
import type ISourceSpan from "../../../types/ISourceSpan";
import ESourceLanguage from "../../../utils/types/ESourceLanguage";
import TTypeUtils from "../../../utils/TTypeUtils";
import ISR_TYPE_NAME from "../../../utils/constants/ISR_TYPE_NAME";

/** The empty span at a file's start, where no declaration is */
const NO_DECLARATION: ISourceSpan = {
  line: 1,
  column: 0,
  endLine: 1,
  endColumn: 0,
};

/**
 * ADR-040's built-in `ISR`, `void (*)(void)`, as the callback type a function
 * given to one is held to (E0879, #1498). No program declares it, so its
 * signature is described here once, in the shape every callback type has,
 * and judged by the comparison every callback type is judged by.
 */
class IsrCallbackType {
  /**
   * The built-in's signature, as a file being analyzed sees it. No program
   * declares it, so its span is the empty one at the file's start: an error
   * about an `ISR` place is about its own position, never a declaration's
   */
  static of(sourceFile: string): IFunctionSymbol {
    return {
      kind: "function",
      name: ISR_TYPE_NAME,
      fullyQualifiedCName: ISR_TYPE_NAME,
      cnxScopedName: ISR_TYPE_NAME,
      scopePath: "",
      sourceFile,
      span: NO_DECLARATION,
      sourceLanguage: ESourceLanguage.Cnx,
      visibility: "public",
      parameters: [],
      returnType: TTypeUtils.createPrimitive("void"),
      returnOverflowBehavior: "clamp",
      returnOverflowBounds: null,
    };
  }
}

export default IsrCallbackType;
