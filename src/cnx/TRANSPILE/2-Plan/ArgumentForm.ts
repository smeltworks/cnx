import TYPE_MAP from "./types/TYPE_MAP";
import CallExprUtils from "./CallExprUtils";
import type TArgumentForm from "./types/TArgumentForm";
import type TArgumentShape from "./types/TArgumentShape";
import type IPlannedArgument from "./types/IPlannedArgument";

/** Parameter types a string's element is not cast to a pointer of */
const NOT_CAST_TO = new Set(["float", "double", "bool", "void"]);

/**
 * ADR-006: how a by-reference argument is written -- 2.2 plans the C type it
 * writes and 2.3 writes it, from this one decision (#1991)
 */
class ArgumentForm {
  /**
   * How an argument passed by reference is written (#1991): the one decision
   * 2.3 writes it by and 2.2 plans its C type from. `pointer` is whether the
   * parameter is a pointer, the answer the callee's signature is written from
   * (#2140): a C++ reference parameter binds the argument as it stands.
   */
  static of(
    isIdentifier: boolean,
    targetParamBaseType: string | undefined,
    shape: TArgumentShape,
    cppMode: boolean,
    paramIsConst: boolean,
    pointer: boolean,
  ): TArgumentForm {
    if (isIdentifier) return { kind: "identifier", address: pointer };

    const lvalueType = shape.getLvalueType();
    if (lvalueType === null) {
      return ArgumentForm.rvalue(
        targetParamBaseType,
        shape,
        cppMode,
        paramIsConst,
        pointer,
      );
    }
    if (lvalueType === "member") {
      return ArgumentForm.member(
        targetParamBaseType,
        shape,
        paramIsConst,
        pointer,
      );
    }

    // A string's element goes to an integer pointer parameter cast
    const cType =
      targetParamBaseType && shape.isStringSubscriptAccess()
        ? TYPE_MAP[targetParamBaseType]
        : undefined;
    return {
      kind: "lvalue",
      cast: cType && !NOT_CAST_TO.has(cType) ? cType : null,
      address: pointer,
    };
  }

  /**
   * C++: an rvalue binds to `const T&`, and a pointer parameter a C callback
   * typedef asks for takes the address of the temporary that binds (#2140);
   * the parameter is read-only, as a const pointer's must be (E0879). C takes a
   * compound literal's address, which a struct literal already is (#1530) --
   * that arm only for a parameter the callee does not write, since a write to
   * a `mut` one would land in the temporary. A scalar still gets `&(T){v}`
   * for a `mut` one (#1203). A read-only parameter a C callback typedef takes
   * by value never reaches here: it is passed by value (#895)
   */
  private static rvalue(
    targetParamBaseType: string | undefined,
    shape: TArgumentShape,
    cppMode: boolean,
    paramIsConst: boolean,
    pointer: boolean,
  ): TArgumentForm {
    if (cppMode && pointer && targetParamBaseType) {
      return {
        kind: "rvalue-address",
        cType: CallExprUtils.mapTypeToCType(targetParamBaseType),
      };
    }
    if (!cppMode && paramIsConst && shape.isCompoundLiteral()) {
      return { kind: "literal-address" };
    }
    const cType = targetParamBaseType
      ? TYPE_MAP[targetParamBaseType]
      : undefined;
    return {
      kind: "rvalue",
      compoundLiteral: !cType || cType === "void" || cppMode ? null : cType,
    };
  }

  /**
   * A struct member: a whole array, a C++ conversion temporary, or itself. A
   * pointer parameter never takes a hoisted temporary (#2140): a read-only one
   * takes the converted value's address where it stands, as an rvalue does, so
   * a ternary arm not taken does not read the member; a `mut` one takes the
   * member's own address, so the callee's write reaches it
   */
  private static member(
    targetParamBaseType: string | undefined,
    shape: TArgumentShape,
    paramIsConst: boolean,
    pointer: boolean,
  ): TArgumentForm {
    const arrayStatus = shape.getMemberAccessArrayStatus();
    if (arrayStatus === "array") return { kind: "array" };
    if (
      arrayStatus === "not-array" &&
      targetParamBaseType &&
      shape.isCppMemberConversionRequired(targetParamBaseType)
    ) {
      const cType = CallExprUtils.mapTypeToCType(targetParamBaseType);
      if (!pointer) return { kind: "member-temp", cType };
      if (paramIsConst) return { kind: "rvalue-address", cType };
    }
    return { kind: "lvalue", cast: null, address: pointer };
  }

  /**
   * Whether `form` is a temporary 2.2 planned the argument built into -- a
   * `string<N>` built apart (#2239), or a list or a string for an array
   * parameter -- which is written the same however its parameter is passed
   */
  static isBuilt(form: TArgumentForm | null): boolean {
    return form?.kind === "string-built" || form?.kind === "array-temp";
  }

  /**
   * ADR-049 (#1414): whether `planned` passes the argument's object itself --
   * its address to a C pointer parameter, or the name or lvalue bound by
   * reference -- rather than a value read from it. Such an argument is no
   * load: the callee reaches the object, and an atomic load would leave it
   * nothing to point at.
   */
  static passesItsObject(planned: IPlannedArgument): boolean {
    return (
      planned.cForm === "address-of" ||
      planned.form?.kind === "identifier" ||
      planned.form?.kind === "lvalue"
    );
  }

  /** The C type `form` writes, or null */
  static cTypeOf(form: TArgumentForm): string | null {
    switch (form.kind) {
      case "member-temp":
      case "rvalue-address":
        return form.cType;
      case "lvalue":
        return form.cast;
      case "rvalue":
        return form.compoundLiteral;
      case "array-temp":
        return form.array.elementCType;
      default:
        return null;
    }
  }
}

export default ArgumentForm;
