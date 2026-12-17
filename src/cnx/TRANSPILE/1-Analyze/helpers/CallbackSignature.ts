/**
 * ADR-029: whether two cnx functions have one signature -- their return
 * type, and each parameter's type, `mut` and array shape. A function placed
 * in a callback slot shares its signature with the slot's type, so a value
 * of a callback type holds a function of that signature.
 */
import type IFunctionSymbol from "../../../types/symbols/IFunctionSymbol";
import TypeResolver from "../../../utils/TypeResolver";

class CallbackSignature {
  static matches(a: IFunctionSymbol, b: IFunctionSymbol): boolean {
    if (
      TypeResolver.getTypeName(a.returnType) !==
      TypeResolver.getTypeName(b.returnType)
    ) {
      return false;
    }
    if (a.parameters.length !== b.parameters.length) return false;
    return a.parameters.every((pa, i) => {
      const pb = b.parameters[i];
      return (
        TypeResolver.getTypeName(pa.type) ===
          TypeResolver.getTypeName(pb.type) &&
        pa.isConst === pb.isConst &&
        pa.isArray === pb.isArray
      );
    });
  }
}

export default CallbackSignature;
