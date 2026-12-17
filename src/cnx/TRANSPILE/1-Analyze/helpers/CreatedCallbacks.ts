import invariant from "../../../utils/invariant";
import StructDefault from "../../../utils/StructDefault";
import TTypeUtils from "../../../utils/TTypeUtils";
import type TType from "../../../types/TType";
import type IFunctionSymbol from "../../../types/symbols/IFunctionSymbol";
import type IStructFieldDefault from "../../../types/IStructFieldDefault";
import type IStructDefaultFacts from "../../../types/IStructDefaultFacts";
import type IAnalysisContext from "../types/IAnalysisContext";

/**
 * ADR-029: each function a variable of a type holds from its creation when
 * no initializer is written -- a callback's own function, and each callback
 * field's at any depth, for every element of an array. ADR-015: the
 * variable is created holding them, so each is handed over there.
 */
class CreatedCallbacks {
  static of(
    type: TType,
    context: Pick<IAnalysisContext, "program" | "symbols">,
  ): readonly IFunctionSymbol[] {
    const element = type.kind === "array" ? type.elementType : type;
    if (!("name" in element)) return [];
    const facts = StructDefault.factsOf(context.symbols, context.program);
    return CreatedCallbacks.held(
      StructDefault.defaultOf(
        element.name,
        TTypeUtils.isCallback(element),
        facts,
      ),
      facts,
      context,
    );
  }

  private static held(
    value: IStructFieldDefault["value"] | null,
    facts: IStructDefaultFacts,
    context: Pick<IAnalysisContext, "program">,
  ): readonly IFunctionSymbol[] {
    if (value?.kind === "callback") {
      const held = context.program.symbolByCName(value.functionName);
      invariant(
        held?.kind === "function",
        `a callback type is a function ('${value.functionName}')`,
      );
      return [held];
    }
    if (value?.kind !== "struct") return [];
    return StructDefault.fieldsOf(value.structName, facts).flatMap((field) =>
      CreatedCallbacks.held(field.value, facts, context),
    );
  }
}

export default CreatedCallbacks;
