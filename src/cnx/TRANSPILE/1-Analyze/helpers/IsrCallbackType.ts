import type IFunctionSymbol from "../../../types/symbols/IFunctionSymbol";
import type ISourceSpan from "../../../types/ISourceSpan";
import ESourceLanguage from "../../../utils/types/ESourceLanguage";
import TTypeUtils from "../../../utils/TTypeUtils";

/**
 * ADR-040's built-in `ISR`, `void (*)(void)`, as the callback type a function
 * given to one is held to (E0879, #1498). No program declares it, so its
 * signature is described here once, in the shape every callback type has,
 * and judged by the comparison every callback type is judged by.
 */
class IsrCallbackType {
  /** The type name a slot of the built-in writes */
  static readonly NAME = "ISR";

  /** The built-in's signature, about the slot at `span` in `sourceFile` */
  static at(sourceFile: string, span: ISourceSpan): IFunctionSymbol {
    return {
      kind: "function",
      name: IsrCallbackType.NAME,
      fullyQualifiedCName: IsrCallbackType.NAME,
      cnxScopedName: IsrCallbackType.NAME,
      scopePath: "",
      sourceFile,
      span,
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
