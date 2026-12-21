import BindingSite from "../../../utils/BindingSite";
import EnumValueResolver from "../EnumValueResolver";
import type TEnumValueKind from "../../../types/TEnumValueKind";
import type TExpression from "../../../types/syntax/TExpression";
import type IAnalysisContext from "../types/IAnalysisContext";
import type IBaseAnalysisError from "../types/IBaseAnalysisError";

const ASSIGN_HELP =
  "ADR-017: an enum is its own type, not an integer. Assign one of its members, or convert explicitly with a cast.";

/** E0428's words for a value that is no member of the enum it lands in */
class EnumConversion {
  static intoEnum(
    leaf: TExpression,
    kind: TEnumValueKind,
    enumType: string,
    context: IAnalysisContext,
  ): IBaseAnalysisError {
    return {
      code: "E0428",
      span: leaf.span,
      declaredAt: BindingSite.ofCName(enumType, context),
      message: `Cannot assign ${EnumValueResolver.describe(kind)} to ${enumType} enum`,
      helpText: ASSIGN_HELP,
    };
  }
}

export default EnumConversion;
