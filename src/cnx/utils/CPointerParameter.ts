import type ICParameterInfo from "../types/symbols/c/ICParameterInfo";
import type ICppParameterInfo from "../types/symbols/cpp/ICppParameterInfo";
import type ITypeAsRead from "../types/symbols/ITypeAsRead";

type TParameter = ICParameterInfo | ICppParameterInfo;

/**
 * What a C function's pointer parameter takes (#1977): 2.1's E0895 and the
 * render's address-of read the one answer.
 */
class CPointerParameter {
  /**
   * #2541: the type C reads a parameter as, and whether its innermost pointee
   * is const: the pointer its typedef names, as 1.4 settled it (`bytes_t` is
   * `uint8_t*`), or the type it spells. 2.1's checks and 2.2's `&` read this
   * one answer.
   */
  static asRead(
    parameter: Pick<TParameter, "type" | "isConst" | "spelledPointer">,
  ): ITypeAsRead {
    return (
      parameter.spelledPointer ?? {
        type: parameter.type,
        isConst: parameter.isConst,
      }
    );
  }

  /** `asRead`, spelled with its `const`: `const char*` */
  static spelledAsRead(parameter: TParameter): string {
    const read = CPointerParameter.asRead(parameter);
    return `${read.isConst ? "const " : ""}${read.type}`;
  }

  /**
   * What a parameter of exactly one pointer points to (`pointee`), as C reads
   * it. Null for a pointer to a function, whose `type` is what that function
   * returns (#2348 review): no object is reached through it.
   */
  static pointeeOf(parameter: TParameter): string | null {
    return parameter.isFunctionPointer === true
      ? null
      : CPointerParameter.pointee(CPointerParameter.asRead(parameter).type);
  }

  /**
   * What a parameter of exactly one pointer points to, without qualifiers:
   * `const uint8_t*` is `uint8_t`. Null for anything else.
   */
  static pointee(type: string | undefined): string | null {
    const trimmed = type?.trim() ?? "";
    const star = trimmed.indexOf("*");
    if (star < 0 || star !== trimmed.length - 1) return null;
    return trimmed
      .slice(0, star)
      .split(/\s+/)
      .filter((word) => word !== "" && word !== "const" && word !== "volatile")
      .join(" ");
  }

  /**
   * Whether a pointer parameter takes the address of a value `valueDepth`
   * pointers deep whose C type is `argType`: a `Dev*` handle for a `Dev**`
   * (#895), a `handle_t` for a `handle_t*` (#832). 2.2's `&` and the end of a
   * C_NULL check (#2559 review) read this one answer.
   */
  static takesAddressOf(
    paramType: string,
    argType: string,
    valueDepth: number,
  ): boolean {
    if (valueDepth > 0) {
      return paramType.split("*").length - 1 === valueDepth + 1;
    }
    // indexOf/slice instead of a regex, which SonarCloud S5852 flags
    const star = paramType.indexOf("*");
    return star >= 0 && paramType.slice(0, star).trim() === argType;
  }

  /**
   * Whether a callee may store through a pointer parameter's last `*`: not
   * through `const getter_t *`, whose `const` a header's parameter records
   * on `isConst`, nor `FILE * const *`. `isConst` is the innermost pointee's,
   * so for `const char **` the callee may still store a `char *`.
   */
  static storesThroughLast(parameter: TParameter): boolean {
    if (parameter.isFunctionPointer === true) return false;
    const type = CPointerParameter.asRead(parameter).type;
    const last = type.lastIndexOf("*");
    const previous = last > 0 ? type.lastIndexOf("*", last - 1) : -1;
    if (previous < 0) return !CPointerParameter.pointsToConst(parameter);
    return !type
      .slice(previous + 1, last)
      .split(/\s+/)
      .includes("const");
  }

  /** Whether the parameter points to const: the C function will not write through it */
  static pointsToConst(parameter: TParameter): boolean {
    if (parameter.isFunctionPointer === true) return true;
    const read = CPointerParameter.asRead(parameter);
    const star = read.type.indexOf("*");
    return (
      read.isConst ||
      read.type.slice(0, Math.max(star, 0)).split(/\s+/).includes("const")
    );
  }

  /**
   * Whether the callee may write what the argument it is handed points to.
   * #986: `uint8_t data[8]` is a `uint8_t *` the callee may write through too,
   * and #2062: so is a C++ `Sensor&` that is not `const`. Through a pointer
   * to a pointer, `Point* const*`, it may write what the pointer it reaches
   * points to, as through a `Point*`.
   */
  static writesThrough(parameter: TParameter): boolean {
    if (
      CPointerParameter.pointeeOf(parameter) !== null ||
      CPointerParameter.reachesPointer(parameter)
    ) {
      return !CPointerParameter.pointsToConst(parameter);
    }
    if ("isReference" in parameter && parameter.isReference === true) {
      return !parameter.isConst;
    }
    return (
      parameter.isArray &&
      !parameter.isConst &&
      !parameter.type.split(/\s+/).includes("const")
    );
  }

  /**
   * Whether the callee may write the argument it is handed: what that points
   * to (`writesThrough`), or, for a pointer to a pointer, the pointer itself,
   * which 2.2 passes by its address (`reopen(&device)` for a `Device**`) and
   * the callee may store a new one through (`storesThroughLast`). E0899's
   * write tracking and E0900's read-only check read this one answer.
   */
  static writesArgument(parameter: TParameter): boolean {
    return (
      CPointerParameter.writesThrough(parameter) ||
      (CPointerParameter.reachesPointer(parameter) &&
        CPointerParameter.storesThroughLast(parameter))
    );
  }

  /**
   * The parameter spelled so the callee writes nothing through it, which
   * E0900 offers: `const` on what it points to and on each pointer it
   * reaches, `const Device* const*`, with a `volatile` on what it points to
   * kept (`const volatile uint8_t*`). Null for a pointer to a function and
   * for a parameter that is no pointer.
   */
  static constSpelled(parameter: TParameter): string | null {
    if (parameter.isFunctionPointer === true) return null;
    const type = CPointerParameter.asRead(parameter).type;
    const stars = type.split("*").length - 1;
    if (stars === 0) return null;
    const words = type
      .slice(0, type.indexOf("*"))
      .split(/\s+/)
      .filter((word) => word !== "" && word !== "const");
    // A spelled parameter's `volatile` qualifies what it points to, and 1.2
    // keeps it apart from `type`
    if (
      parameter.isVolatile === true &&
      parameter.spelledPointer === undefined &&
      !words.includes("volatile")
    ) {
      words.unshift("volatile");
    }
    return `const ${words.join(" ")}${"* const".repeat(stars - 1)}*`;
  }

  /**
   * Whether a parameter is a pointer to a pointer as C reads it (`Device**`,
   * or a `PointRef*`): not a pointer to a function, whose `type` is what the
   * function returns
   */
  private static reachesPointer(parameter: TParameter): boolean {
    return (
      parameter.isFunctionPointer !== true &&
      CPointerParameter.asRead(parameter).type.split("*").length - 1 >= 2
    );
  }
}

export default CPointerParameter;
