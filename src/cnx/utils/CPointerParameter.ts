import type ICParameterInfo from "../types/symbols/c/ICParameterInfo";
import type ICppParameterInfo from "../types/symbols/cpp/ICppParameterInfo";
import type IResolvedSymbols from "../types/IResolvedSymbols";
import type IOperandType from "../types/IOperandType";
import CNX_TO_C_TYPE_MAP from "./constants/TypeMappings";
import ForeignTypeFacts from "./ForeignTypeFacts";

/** What following a C or C++ header's typedefs asks of the symbols */
type TTypedefLookup = Pick<IResolvedSymbols, "getCSymbol" | "getCppSymbol">;

/** What reading a C type's identity asks of the symbols */
type TTypeLookups = TTypedefLookup &
  Pick<IResolvedSymbols, "getStructTagForTypedef">;

/** One spelling of a C type on its typedef chain */
interface ITypeSpelling {
  readonly text: string;
  /**
   * Whether a typedef followed to reach it was declared const (`typedef
   * const char* text_t`, whose `const` 1.3 keeps apart from the type)
   */
  readonly typedefConst: boolean;
}

/**
 * What a C function's pointer parameter takes (#1977): 2.1's E0895 and the
 * render's address-of read the one answer.
 */
class CPointerParameter {
  /**
   * The C type of a value an argument hands over, as the pointee is compared
   * with it: a header's spelling of a type whose width cnx does not fix
   * (`size_t`), or cnx's type as C writes it (`u8` is `uint8_t`)
   */
  static valueType(typed: IOperandType, typeName: string): string {
    return typed.cType ?? CNX_TO_C_TYPE_MAP[typeName] ?? typeName;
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
   * Each spelling a C type has, its typedefs followed: `text_t`, then the
   * `const char*` it names. The chain ends at a name that is no typedef, or
   * one already seen. A C++ header's typedef or `using` alias is one too
   * (Devin, #2746: `HandlerAlias**` read as no pointer to a `Handler`). The
   * one typedef walk every reader of a C pointer's type takes.
   */
  static spellings(
    type: string,
    symbols: TTypedefLookup | null,
  ): ITypeSpelling[] {
    const found: ITypeSpelling[] = [];
    const seen = new Set<string>();
    let text = type;
    let typedefConst = false;
    for (;;) {
      found.push({ text, typedefConst });
      const name = CPointerParameter.unqualified(text);
      if (symbols === null || seen.has(name)) return found;
      seen.add(name);
      const symbol = ForeignTypeFacts.foreignSymbol(symbols, name);
      if (symbol?.kind !== "type" || typeof symbol.type !== "string") {
        return found;
      }
      typedefConst ||= "isConst" in symbol && symbol.isConst === true;
      text = symbol.type;
    }
  }

  /**
   * Whether a C type is a pointer, of any depth, its typedefs followed:
   * `char*`, `char**`, or a `TaskHandle_t` declared `typedef struct Task*
   * TaskHandle_t`
   */
  static isPointer(type: string, symbols: TTypedefLookup | null): boolean {
    return CPointerParameter.spellings(type, symbols).some((spelling) =>
      spelling.text.trim().endsWith("*"),
    );
  }

  /** A type's spelling without `const` or `volatile` */
  static unqualified(type: string): string {
    return type
      .replaceAll(/\b(?:const|volatile)\b/g, "")
      .replaceAll(/\s+/g, " ")
      .trim();
  }

  /**
   * Whether a pointer parameter takes the address of a value `valueDepth`
   * pointers deep whose C type is `argType`: a `Dev*` handle for a `Dev**`
   * (#895), a `handle_t` for a `handle_t*` (#832). A value already a pointer
   * goes by its address only to a parameter one pointer deeper whose
   * innermost type is the value's, typedefs and struct tags followed: an
   * `int**` takes no `Handler` a C function type parameter holds, and the
   * first overload of `choose(int**)`, `choose(Handler*)` made `&cb` pick
   * `choose(void*)` (Devin, #2746). 2.2's `&`, 2.1's write through it and
   * the end of a C_NULL check (#2559 review) read this one answer.
   */
  static takesAddressOf(
    paramType: string,
    argType: string,
    valueDepth: number,
    symbols: TTypeLookups | null,
  ): boolean {
    if (valueDepth > 0) {
      return (
        paramType.split("*").length - 1 === valueDepth + 1 &&
        CPointerParameter.sameInnermost(paramType, argType, symbols)
      );
    }
    // indexOf/slice instead of a regex, which SonarCloud S5852 flags
    const star = paramType.indexOf("*");
    return star >= 0 && paramType.slice(0, star).trim() === argType;
  }

  /**
   * Whether two C types name one innermost type, under their pointers and
   * qualifiers: some spelling each has on its typedef chain, read as the
   * struct tag it aliases, is the other's
   */
  private static sameInnermost(
    one: string,
    other: string,
    symbols: TTypeLookups | null,
  ): boolean {
    const names = (type: string): string[] =>
      CPointerParameter.spellings(
        CPointerParameter.innermost(type),
        symbols,
      ).map((spelling) => {
        const name = CPointerParameter.innermost(spelling.text);
        return symbols?.getStructTagForTypedef(name) ?? name;
      });
    const theirs = new Set(names(other));
    return names(one).some((name) => theirs.has(name));
  }

  /** A type under its pointers, qualifiers and `struct`/`union` keyword */
  private static innermost(type: string): string {
    return CPointerParameter.unqualified(type.replaceAll("*", " "))
      .replace(/^(?:struct|union|enum) /, "")
      .trim();
  }

  /**
   * Whether a callee may store through a pointer parameter's last `*`: not
   * through `const getter_t *`, whose `const` a header's parameter records
   * on `isConst`, nor `FILE * const *`. `isConst` is the innermost pointee's,
   * so for `const char **` the callee may still store a `char *`.
   */
  static storesThroughLast(parameter: ICParameterInfo): boolean {
    const type = parameter.type;
    const last = type.lastIndexOf("*");
    const previous = last > 0 ? type.lastIndexOf("*", last - 1) : -1;
    if (previous < 0) return !CPointerParameter.pointsToConst(parameter);
    return !type
      .slice(previous + 1, last)
      .split(/\s+/)
      .includes("const");
  }

  /** Whether the parameter points to const: the C function will not write through it */
  static pointsToConst(parameter: ICParameterInfo): boolean {
    const star = parameter.type.indexOf("*");
    return (
      parameter.isConst ||
      parameter.type.slice(0, Math.max(star, 0)).split(/\s+/).includes("const")
    );
  }

  /**
   * #986: `uint8_t data[8]` is a `uint8_t *` the callee may write through too,
   * and #2062: so is a C++ `Sensor&` that is not `const`. A pointer of any
   * depth is written through its last level: a `Dev**` out-parameter stores
   * a handle where the argument is, and `Dev* const*` does not. A reference
   * writes the object it binds to unless that object is const: `Handler *&`
   * reseats the caller's pointer, and `Handler *const &` cannot.
   */
  static writesThrough(
    parameter: ICParameterInfo | ICppParameterInfo,
  ): boolean {
    if ("isReference" in parameter && parameter.isReference === true) {
      return parameter.referencesConst !== true;
    }
    if (CPointerParameter.pointee(parameter.type) !== null) {
      return !CPointerParameter.pointsToConst(parameter);
    }
    if (parameter.type.trim().endsWith("*")) {
      return CPointerParameter.storesThroughLast(parameter);
    }
    return (
      parameter.isArray &&
      !parameter.isConst &&
      !parameter.type.split(/\s+/).includes("const")
    );
  }
}

export default CPointerParameter;
