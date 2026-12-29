import type IExtractedParameter from "../2-Parse/shared/IExtractedParameter";
import type ICParameterInfo from "../../types/symbols/c/ICParameterInfo";
import type ICppParameterInfo from "../../types/symbols/cpp/ICppParameterInfo";

/**
 * A header function's parameters as 1.3 records them, from 1.2's lowering:
 * one mapping for a C header's and a C++ one's (#2745), so a parameter
 * declared alike in a `.h` and a `.hpp` is recorded alike. Each language's
 * lowering leaves out what it cannot write: C has no `T&` and no default.
 */
class HeaderParameters {
  static fromLowered(
    extracted: readonly IExtractedParameter[],
  ): (ICParameterInfo & ICppParameterInfo)[] {
    return extracted.map((p) => ({
      name: p.name,
      type: p.type,
      isConst: p.isConst,
      isArray: p.isArray,
      ...(p.arrayDimensions && { arrayDimensions: p.arrayDimensions }),
      ...(p.isNestedDeclarator && { isNestedDeclarator: true }),
      ...(p.isFunctionPointer && { isFunctionPointer: true }),
      ...(p.functionParameters !== undefined && {
        functionParameters: p.functionParameters,
      }),
      ...(p.isVolatile && { isVolatile: true }),
      ...(p.constPointerElement && { constPointerElement: true }),
      ...(p.isReference === true && { isReference: true }),
      ...(p.isRvalueReference === true && { isRvalueReference: true }),
      ...(p.referencesConst === true && { referencesConst: true }),
      ...(p.hasDefault === true && { hasDefault: true }),
    }));
  }
}

export default HeaderParameters;
