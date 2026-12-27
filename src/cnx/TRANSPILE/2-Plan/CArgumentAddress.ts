import type IArgumentPassing from "./types/IArgumentPassing";
import type ICArgumentFacts from "./types/ICArgumentFacts";
import type IPlanQueries from "./types/IPlanQueries";
import type TCArgumentForm from "./types/TCArgumentForm";
import CPointerParameter from "../../utils/CPointerParameter";
import ParameterByValue from "../../utils/ParameterByValue";
import type ICTypeContext from "../../utils/types/ICTypeContext";

type TTypeQueries = Pick<
  IPlanQueries,
  "isKnownStruct" | "isIntegerType" | "isFloatType"
>;

/**
 * How an argument to a C or C++ function is written: whether it takes `&` to
 * match the pointer parameter the callee declares (#1991), or the conversion
 * of a scanf-family call's literal format that fills it (#2117). 2.2 decides
 * it once per argument and 2.3 writes the answer.
 */
class CArgumentAddress {
  static formOf(
    facts: ICArgumentFacts,
    queries: TTypeQueries,
    context: ICTypeContext,
  ): TCArgumentForm {
    const param = facts.param;
    if (param === undefined) {
      // A whole array or a string is already where the conversion writes
      return facts.filledByFormat && !facts.isArray
        ? "address-of"
        : "as-written";
    }
    if (!param.baseType.endsWith("*")) return "as-written";
    // Issue #937: a callback-promoted parameter is already the pointer the
    // callback's typedef takes, so it is passed as its own name
    if (facts.promotedHandle) return "promoted-handle";
    return CArgumentAddress.needsAddressOf(param, facts, queries, context)
      ? "address-of"
      : "as-written";
  }

  /**
   * Issue #322: a struct passed to a pointer parameter. Issue #832: a
   * typedef'd pointer type, a `handle_t` passed to a `handle_t*`.
   *
   * A value that is already a pointer takes `&` only for a parameter exactly
   * one pointer deeper: a handle IS the argument for a `Dev*`, and its address
   * is the argument for a `Dev**`, an out-parameter the callee writes a new
   * handle through.
   *
   * A whole array never takes `&`. C decays it to a pointer to its first
   * element, which is what a pointer parameter takes; its address is a pointer
   * to the ARRAY -- `CPoint (*)[2]`, or `CPoint**` for a parameter.
   */
  private static needsAddressOf(
    param: NonNullable<IArgumentPassing["param"]>,
    facts: ICArgumentFacts,
    queries: TTypeQueries,
    context: ICTypeContext,
  ): boolean {
    const argType = facts.argType;
    // Only an object has an address: 2.1's E0970 rejects any other value a
    // parameter would take the address of (#1978)
    if (argType === null) return false;
    if (param.isArray || facts.isArray) return false;
    // A value C holds as a pointer, as 2.1 decided it once: E0895 judged
    // the same pointer, so the address is taken only where the types are one
    const held = facts.held;
    if (held !== null) {
      return CPointerParameter.takesAddressOf(
        param.baseType,
        held.cType,
        held.depth,
        context,
      );
    }
    return (
      queries.isKnownStruct(argType) ||
      CArgumentAddress.parameterTakesAddress(
        param.baseType,
        argType,
        facts.argCType,
        queries,
        context,
      )
    );
  }

  /**
   * Whether a pointer parameter takes the address of a value of `argType`.
   *
   * An array of primitives decays to a pointer by itself (uint8_t[] to
   * uint8_t*); a scalar object of the pointee's type -- a variable, a field,
   * an element, a header's variable -- is passed by its address (#1978:
   * `const u8 b` to `const uint8_t*` was `b`, a pointer made from an
   * integer), compared as C spells its type (`CPointerParameter.pointsToA`),
   * so a header's `size_t` takes `&` for a `size_t*` and a `u64` does not. A
   * typedef'd pointer type matches: `handle_t` takes `&` for a `handle_t*`.
   */
  private static parameterTakesAddress(
    paramType: string,
    argType: string,
    argCType: string | null,
    queries: TTypeQueries,
    context: ICTypeContext,
  ): boolean {
    if (
      queries.isIntegerType(argType) ||
      queries.isFloatType(argType) ||
      ParameterByValue.isKnownPrimitiveType(argType)
    ) {
      const pointee = CPointerParameter.pointee(paramType);
      return (
        argCType !== null &&
        pointee !== null &&
        CPointerParameter.pointsToA(argCType, pointee, context.symbolTable)
      );
    }
    return CPointerParameter.takesAddressOf(paramType, argType, 0, context);
  }
}

export default CArgumentAddress;
