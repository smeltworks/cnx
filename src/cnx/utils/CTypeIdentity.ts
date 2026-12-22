/**
 * #1619, #2774: whether two C types are one type, by C type identity under
 * the run's own header compiler. A header typedef is followed to the type it
 * names, and a `<stdint.h>`-family name is the type the compiler's macros
 * give it: `uint32_t` is an `unsigned long` under arm-none-eabi-gcc and an
 * `unsigned int` under x86-64 gcc, and two C types of one width are still two
 * types (C11 6.2.7).
 *
 * A type the run cannot read in full -- a typedef of a function pointer or of
 * an array, a name no lowered header declares (a system header's `time_t`) --
 * is "unknown", never a mismatch. E0879 judges a callback's signature with
 * it, and a pointer argument's innermost type is compared with it
 * (`CPointerParameter.innermostMatch`).
 */
import CallbackParameterShape from "./CallbackParameterShape";
import DeclaredTypeFacts from "./DeclaredTypeFacts";
import ForeignTypeFacts from "./ForeignTypeFacts";
import TypedefParamParser from "./TypedefParamParser";
import CNX_TO_C_TYPE_MAP from "./constants/TypeMappings";
import type ICType from "./types/ICType";
import type ICTypeContext from "./types/ICTypeContext";
import type IFunctionPointerSpelling from "./types/IFunctionPointerSpelling";
import type IFunctionTypePart from "./types/IFunctionTypePart";
import type TTypeMatch from "./types/TTypeMatch";

/** The words C's integer type spellings are made of, in any order */
const INTEGER_WORDS = new Set([
  "signed",
  "unsigned",
  "char",
  "short",
  "int",
  "long",
]);

/** Base type names C itself spells, beyond the integer words */
const BUILTIN_BASES = new Set(["void", "float", "double", "long double"]);

class CTypeIdentity {
  /**
   * A C type as a header or the `_fp` typedef spells it: `const Reading*`,
   * `const Reading&`, or a parameter's `Reading*` with its pointee's `const`
   * and its array-ness given apart
   */
  static parse(
    text: string,
    isConst: boolean,
    isArray: boolean,
    isVolatile = false,
  ): ICType {
    const stars = (text.match(/\*/g) ?? []).length + (isArray ? 1 : 0);
    const indirection = "*".repeat(stars) + (text.includes("&") ? "&" : "");
    const words = text.replaceAll(/[*&]/g, " ").split(/\s+/).filter(Boolean);
    const qualified = words.includes("const") || isConst;
    const volatileQualified = words.includes("volatile") || isVolatile;
    const base = words
      .filter((word) => word !== "const" && word !== "volatile")
      .join(" ");
    const pointed = indirection !== "";
    return {
      base,
      indirection,
      pointeeConst: pointed && qualified,
      pointeeVolatile: pointed && volatileQualified,
      baseConst: !pointed && qualified,
      baseVolatile: !pointed && volatileQualified,
    };
  }

  static same(a: ICType, b: ICType, context: ICTypeContext): TTypeMatch {
    if (CTypeIdentity.equal(a, b, context)) return "match";
    const resolvedA = CTypeIdentity.resolve(a, context);
    const resolvedB = CTypeIdentity.resolve(b, context);
    if (resolvedA === null || resolvedB === null) return "unknown";
    return CTypeIdentity.equal(resolvedA, resolvedB, context)
      ? "match"
      : "mismatch";
  }

  /** A definite mismatch anywhere wins; otherwise any unknown part is unknown */
  static combined(verdicts: readonly TTypeMatch[]): TTypeMatch {
    if (verdicts.includes("mismatch")) return "mismatch";
    return verdicts.includes("unknown") ? "unknown" : "match";
  }

  /**
   * #2774, #2786: whether two C function types are one, as C tells them
   * apart (C11 6.7.6.3p15): the same result, and as many parameters, each of
   * the same type, a parameter's name and its own qualifiers taking no part,
   * and an array parameter the pointer C adjusts it to (6.7.6.3p7). A
   * parameter whose declarator cnx reads no type from, a pointer to a
   * function, is "unknown" unless it is spelled alike; so is C's
   * unprototyped `f()` against any other list.
   *
   * The one comparison of two function types: a cnx callback type's, as its
   * `_fp` typedef spells it, a C function's and a C typedef's alike.
   */
  static sameFunctionType(
    one: IFunctionPointerSpelling,
    other: IFunctionPointerSpelling,
    context: ICTypeContext,
  ): TTypeMatch {
    return CTypeIdentity.combined([
      CTypeIdentity.sameResult(one, other, context),
      CTypeIdentity.sameParameters(one.parameters, other.parameters, context),
    ]);
  }

  /**
   * #1498: whether two function types return one type, by
   * `sameFunctionType`'s rule, their parameters left aside
   */
  static sameResult(
    one: IFunctionPointerSpelling,
    other: IFunctionPointerSpelling,
    context: ICTypeContext,
  ): TTypeMatch {
    return CTypeIdentity.samePart(
      TypedefParamParser.resultType(one.result),
      TypedefParamParser.resultType(other.result),
      context,
    );
  }

  /** Two parameter lists, `(int32_t, const char*)`, by `sameFunctionType`'s rule */
  private static sameParameters(
    one: string,
    other: string,
    context: ICTypeContext,
  ): TTypeMatch {
    const ones = TypedefParamParser.parameterTypes(one);
    const others = TypedefParamParser.parameterTypes(other);
    const keys = (parts: readonly IFunctionTypePart[]) =>
      parts.map((part) => part.key).join(",");
    if (keys(ones) === keys(others)) return "match";
    // C's `f()` declares no prototype, where C++'s declares no parameter
    const unprototyped =
      TypedefParamParser.isUnprototyped(one) ||
      TypedefParamParser.isUnprototyped(other);
    if (unprototyped && !context.program.cppMode()) return "unknown";
    if (ones.length !== others.length) return "mismatch";
    return CTypeIdentity.combined(
      ones.map((part, index) =>
        CTypeIdentity.samePart(part, others[index], context),
      ),
    );
  }

  /**
   * Two results, or two parameters, as `TypedefParamParser` reads them. An
   * ellipsis is a match only for an ellipsis.
   */
  private static samePart(
    one: IFunctionTypePart,
    other: IFunctionTypePart,
    context: ICTypeContext,
  ): TTypeMatch {
    if (one.key === other.key) return "match";
    if (one.key === "..." || other.key === "...") return "mismatch";
    if (one.type === null || other.type === null) return "unknown";
    const resolves = (type: string) =>
      CTypeIdentity.resolve(
        CTypeIdentity.parse(type, false, false),
        context,
      ) !== null;
    // An array typedef's own size is not among an array's sizes
    // (`const mac_t m[2]` is `const uint8_t (*)[6]`), so they cannot be
    // counted until each element resolves
    if (
      (one.isArray || other.isArray) &&
      !(resolves(one.type) && resolves(other.type))
    ) {
      return "unknown";
    }
    const rows = CTypeIdentity.sameRows(one.rows, other.rows);
    if (rows !== "match") return rows;
    return CTypeIdentity.same(
      CTypeIdentity.parse(one.type, false, false),
      CTypeIdentity.parse(other.type, false, false),
      context,
    );
  }

  /**
   * An array's sizes after its first, which its adjusted type keeps: two
   * numbers that differ are two types, and two other unalike sizes (a macro,
   * an expression) unknown
   */
  private static sameRows(
    one: ReadonlyArray<number | string>,
    other: ReadonlyArray<number | string>,
  ): TTypeMatch {
    if (one.length !== other.length) return "mismatch";
    return CTypeIdentity.combined(
      one.map((size, index) => {
        const otherSize = other[index];
        if (String(size).trim() === String(otherSize).trim()) return "match";
        return typeof size === "number" && typeof otherSize === "number"
          ? "mismatch"
          : "unknown";
      }),
    );
  }

  private static equal(a: ICType, b: ICType, context: ICTypeContext) {
    if (a.indirection !== b.indirection) return false;
    if (
      a.indirection !== "" &&
      (a.pointeeConst !== b.pointeeConst ||
        a.pointeeVolatile !== b.pointeeVolatile)
    ) {
      return false;
    }
    return (
      CTypeIdentity.identity(a.base, context) ===
      CTypeIdentity.identity(b.base, context)
    );
  }

  /**
   * A header typedef followed until its base names none, its own `*`s and
   * qualifiers counted: `SampleRef` (`typedef Sample *SampleRef`) is
   * `Sample*`, and `CByte *` (`typedef const uint8_t CByte`) is
   * `const uint8_t*`. Null for a typedef of a function pointer or an array,
   * and for a base the run cannot name, whose shape it does not know.
   *
   * It stops at a `<stdint.h>`-family name the compiler's macros define:
   * `identity` takes that name's type from them, and a header's own typedef
   * of it can spell another. avr-libc declares
   * `typedef unsigned int uint64_t __attribute__((__mode__(__DI__)))`, an
   * `unsigned int` only in the words a reader without the attribute sees.
   */
  static resolve(type: ICType, context: ICTypeContext): ICType | null {
    const seen = new Set<string>();
    let current = type;
    for (;;) {
      const name = CTypeIdentity.untagged(current.base);
      if (seen.has(name)) return current;
      seen.add(name);
      if (context.program.headerIntegerType(name) !== null) return current;
      // A C typedef, or a C++ `typedef` or `using` alias (#2777): the one
      // lookup a typedef chain is walked with
      const typedef = ForeignTypeFacts.foreignSymbol(context.symbolTable, name);
      if (typedef?.kind !== "type") {
        return CTypeIdentity.isKnownBase(name, context) ? current : null;
      }
      if (
        typedef.type === undefined ||
        typedef.type.includes("(") ||
        typedef.arrayDimensions?.length
      ) {
        return null;
      }
      current = CTypeIdentity.through(
        current,
        CTypeIdentity.parse(typedef.type, typedef.isConst === true, false),
      );
    }
  }

  /** `use` spelled with a typedef whose own type is `inner` */
  private static through(use: ICType, inner: ICType): ICType {
    const viaUse = use.indirection !== "";
    const innerPointer = inner.indirection !== "";
    // `const SampleRef` is `Sample * const`: the const is the pointer's
    const pointee = (
      useQualified: boolean,
      innerPointee: boolean,
      innerBase: boolean,
    ): boolean => {
      if (innerPointer) return viaUse ? useQualified : innerPointee;
      return viaUse && (useQualified || innerBase);
    };
    return {
      base: inner.base,
      indirection: inner.indirection + use.indirection,
      pointeeConst: pointee(
        use.pointeeConst,
        inner.pointeeConst,
        inner.baseConst,
      ),
      pointeeVolatile: pointee(
        use.pointeeVolatile,
        inner.pointeeVolatile,
        inner.baseVolatile,
      ),
      baseConst: !viaUse && !innerPointer && (use.baseConst || inner.baseConst),
      baseVolatile:
        !viaUse && !innerPointer && (use.baseVolatile || inner.baseVolatile),
    };
  }

  /**
   * A base the run can name: C's own spellings, a `<stdint.h>`-family name
   * the compiler's macros define or cnx's own primitives spell, a C or C++
   * symbol a lowered header declares, or a cnx type. Anything else came from a header the run did not lower.
   */
  private static isKnownBase(name: string, context: ICTypeContext) {
    if (name.split(/\s+/).every((word) => INTEGER_WORDS.has(word))) {
      return true;
    }
    if (BUILTIN_BASES.has(name) || name === "bool" || name === "_Bool") {
      return true;
    }
    if (Object.values(CNX_TO_C_TYPE_MAP).includes(name)) return true;
    if (context.program.headerIntegerType(name) !== null) return true;
    if (
      ForeignTypeFacts.foreignSymbol(context.symbolTable, name) !== undefined
    ) {
      return true;
    }
    if (
      DeclaredTypeFacts.isStruct(context.symbols, context.symbolTable, name)
    ) {
      return true;
    }
    if (context.program.knownEnums().has(name)) return true;
    const functionName = CallbackParameterShape.functionOfTypedef(name);
    return (
      functionName !== null &&
      context.program.symbolByCName(functionName)?.kind === "function"
    );
  }

  /**
   * The type a base type name denotes: a `<stdint.h>`/`<stddef.h>` integer
   * name as the compiler's predefined macros define it, and C's integer
   * spellings in one word order (`long unsigned int` is `unsigned long`).
   */
  private static identity(text: string, context: ICTypeContext): string {
    const untagged = CTypeIdentity.untagged(text);
    const name = context.program.headerIntegerType(untagged) ?? untagged;
    const words = name.split(/\s+/);
    if (words.every((word) => INTEGER_WORDS.has(word))) {
      return CTypeIdentity.integer(words);
    }
    if (name === "bool" || name === "_Bool") return "_Bool";
    return name;
  }

  private static untagged(text: string): string {
    return text.replace(/^(?:struct|enum|union)\s+/, "").trim();
  }

  private static integer(words: readonly string[]): string {
    const unsigned = words.includes("unsigned");
    if (words.includes("char")) {
      if (unsigned) return "unsigned char";
      return words.includes("signed") ? "signed char" : "char";
    }
    const longs = words.filter((word) => word === "long").length;
    let size = "int";
    if (words.includes("short")) size = "short";
    else if (longs === 2) size = "long long";
    else if (longs === 1) size = "long";
    return unsigned ? `unsigned ${size}` : size;
  }
}

export default CTypeIdentity;
