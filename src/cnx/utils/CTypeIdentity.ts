/**
 * #1619, #2774: whether two C types are one type, by C type identity under
 * the run's own header compiler. A header typedef is followed to the type it
 * names, and a `<stdint.h>`-family name is the type the compiler's macros
 * give it: `uint32_t` is an `unsigned long` under arm-none-eabi-gcc and an
 * `unsigned int` under x86-64 gcc, and two C types of one width are still two
 * types (C11 6.2.7).
 *
 * A type the run cannot read in full -- a typedef of a function pointer, one
 * of an array where C adjusts no parameter, a name no lowered header declares
 * (a system header's `time_t`) -- is "unknown", never a mismatch. E0879 judges a callback's signature with
 * it, and a pointer argument's innermost type is compared with it
 * (`CPointerParameter.innermostMatch`).
 */
import CallbackParameterShape from "./CallbackParameterShape";
import DeclaredTypeFacts from "./DeclaredTypeFacts";
import ForeignTypeFacts from "./ForeignTypeFacts";
import TypedefChain from "./TypedefChain";
import TypedefParamParser from "./TypedefParamParser";
import AnonymousStructName from "./AnonymousStructName";
import CNX_TO_C_TYPE_MAP from "./constants/TypeMappings";
import C_TYPE_QUALIFIERS from "./constants/C_TYPE_QUALIFIERS";
import type ICType from "./types/ICType";
import type ICTypeLevel from "./types/ICTypeLevel";
import type ICTypeRows from "./types/ICTypeRows";
import type ICTypeContext from "./types/ICTypeContext";
import type IFunctionPointerSpelling from "./types/IFunctionPointerSpelling";
import type IFunctionTypePart from "./types/IFunctionTypePart";
import type ITypedefLink from "./types/ITypedefLink";
import type TTypedefLookup from "./types/TTypedefLookup";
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

/** GCC's spellings of `restrict`, which `C_TYPE_QUALIFIERS` names beside it */
const RESTRICT_WORDS = new Set(["restrict", "__restrict", "__restrict__"]);

/** Base type names C itself spells, beyond the integer words */
const BUILTIN_BASES = new Set(["void", "float", "double", "long double"]);

class CTypeIdentity {
  /**
   * A C type as a header or the `_fp` typedef spells it: `const Reading*`,
   * `const Reading&`, or a parameter's `Reading*` with its base's `const`
   * and its array-ness given apart. Each `*` and `&` opens a level, whose
   * qualifiers are the words after it (#2776 review): `char * const *` is a
   * pointer to a const pointer to `char`, and `const char **` a pointer to a
   * pointer to a const `char`.
   */
  static parse(
    text: string,
    isConst: boolean,
    isArray: boolean,
    isVolatile = false,
  ): ICType {
    const levels: string[][] = [[]];
    let indirection = "";
    // A `*` or a qualifier a struct with no name writes is its member's
    const unnamed = AnonymousStructName.of(text);
    const tokens = (unnamed?.outside ?? text)
      .replaceAll("*", " * ")
      .replaceAll("&", " & ")
      .split(/\s+/)
      .filter(Boolean);
    for (const token of tokens) {
      if (token === "*" || token === "&") {
        indirection += token;
        levels.push([]);
      } else {
        levels[levels.length - 1].push(token);
      }
    }
    // An array is the pointer C adjusts it to, one level more
    if (isArray) {
      indirection += "*";
      levels.push([]);
    }
    // A word after a `*` that is no qualifier names no type cnx reads, and
    // stays in the base, which the run then cannot name
    const base =
      unnamed?.name ??
      levels
        .flat()
        .filter((word) => !C_TYPE_QUALIFIERS.has(word))
        .join(" ");
    return {
      base,
      indirection,
      levels: levels.map((words, index) =>
        CTypeIdentity.level(
          words,
          index === 0 && isConst,
          index === 0 && isVolatile,
        ),
      ),
    };
  }

  /** One level's qualifiers, from its words and any given apart */
  private static level(
    words: readonly string[],
    isConst: boolean,
    isVolatile: boolean,
  ): ICTypeLevel {
    return {
      isConst: isConst || words.includes("const"),
      isVolatile: isVolatile || words.includes("volatile"),
      isRestrict: words.some((word) => RESTRICT_WORDS.has(word)),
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
    const read = (list: string) =>
      TypedefChain.namesVoid(list.trim().slice(1, -1), context.symbolTable)
        ? [] // `(VOID)`, a vendor header's typedef of `void`, declares none
        : TypedefParamParser.parameterTypes(list);
    const ones = read(one);
    const others = read(other);
    if (ones.length !== others.length) {
      // C's `f()` declares no prototype, where C++'s declares no parameter
      const isUnprototyped =
        TypedefParamParser.isUnprototyped(one) ||
        TypedefParamParser.isUnprototyped(other);
      return isUnprototyped && !context.program.cppMode()
        ? "unknown"
        : "mismatch";
    }
    return CTypeIdentity.combined(
      ones.map((part, index) =>
        CTypeIdentity.samePart(part, others[index], context),
      ),
    );
  }

  /**
   * Two results, or two parameters, as `TypedefParamParser` reads them. An
   * ellipsis is a match only for an ellipsis. 2.1 asks it of one parameter of
   * a function that 2.2 writes in a C typedef's shape, where the rest of the
   * list is not the declaration's (`FunctionTypeFacts`).
   */
  static samePart(
    one: IFunctionTypePart,
    other: IFunctionTypePart,
    context: ICTypeContext,
  ): TTypeMatch {
    // A qualifier on an array typedef's name is its elements', not the parameter's
    const isSpelledAlike = one.key === other.key;
    const isQualifiedAlike =
      one.isConst === other.isConst && one.isVolatile === other.isVolatile;
    if (isSpelledAlike && isQualifiedAlike) return "match";
    if (one.key === "..." || other.key === "...") return "mismatch";
    const read = CTypeIdentity.adjusted(one, context);
    const otherRead = CTypeIdentity.adjusted(other, context);
    if (read === null || otherRead === null) {
      return isSpelledAlike ? "match" : "unknown";
    }
    return CTypeIdentity.combined([
      CTypeIdentity.sameRows(read.rows, otherRead.rows),
      CTypeIdentity.equal(read.type, otherRead.type, context)
        ? "match"
        : "mismatch",
    ]);
  }

  /**
   * A part as C adjusts it (C11 6.7.6.3p7), its typedefs followed: `mac_t`
   * (`typedef uint8_t mac_t[6]`) is a `uint8_t*`, and `mac_t m[2]` a pointer
   * to rows of 6. Null for one the run cannot read in full.
   */
  private static adjusted(
    part: IFunctionTypePart,
    context: ICTypeContext,
  ): ICTypeRows | null {
    if (part.type === null) return null;
    return CTypeIdentity.follow(
      {
        type: CTypeIdentity.parse(
          part.type,
          part.isConst,
          false,
          part.isVolatile,
        ),
        rows: part.rows,
      },
      context,
      true,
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

  /**
   * Two types are one where their bases are and each level but the last
   * holds the same qualifiers: the last is the object's own, which C drops
   * from a parameter's type (C11 6.7.6.3p15)
   */
  private static equal(a: ICType, b: ICType, context: ICTypeContext) {
    if (a.indirection !== b.indirection) return false;
    const inner = a.levels.length - 1;
    for (let index = 0; index < inner; index++) {
      if (!CTypeIdentity.sameLevel(a.levels[index], b.levels[index])) {
        return false;
      }
    }
    return (
      CTypeIdentity.identity(a.base, context) ===
      CTypeIdentity.identity(b.base, context)
    );
  }

  private static sameLevel(a: ICTypeLevel, b: ICTypeLevel): boolean {
    return (
      a.isConst === b.isConst &&
      a.isVolatile === b.isVolatile &&
      a.isRestrict === b.isRestrict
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
    const read = CTypeIdentity.follow({ type, rows: [] }, context, false);
    return read?.type ?? null;
  }

  /**
   * `resolve`, with the sizes of the arrays the type points to, which only a
   * parameter's has: an array typedef's join them (`rowsThrough`)
   */
  private static follow(
    use: ICTypeRows,
    context: ICTypeContext,
    isParameter: boolean,
  ): ICTypeRows | null {
    const seen = new Set<string>();
    let current = use;
    for (;;) {
      const name = CTypeIdentity.untagged(current.type.base);
      if (seen.has(name)) return current;
      seen.add(name);
      if (context.program.headerIntegerType(name) !== null) return current;
      // A C typedef, or a C++ `typedef` or `using` alias (#2777): the one
      // lookup a typedef chain is walked with
      const typedef = TypedefChain.link(name, context.symbolTable);
      if (typedef === null) {
        return CTypeIdentity.isKnownBase(name, context) ? current : null;
      }
      if (AnonymousStructName.outsideOf(typedef.type).includes("(")) {
        return null;
      }
      const isArray = typedef.arrayDimensions.length > 0;
      // An unnamed enum or struct has no name but its typedef's
      if (typedef.type.includes("{")) return isArray ? null : current;
      if (isArray && !isParameter) return null;
      const rows = CTypeIdentity.rowsThrough(current, typedef);
      if (rows === null) return null;
      current = { type: CTypeIdentity.followed(current.type, typedef), rows };
    }
  }

  /**
   * The sizes a parameter's type keeps once a typedef in it is followed: an
   * array typedef's own after the first where the parameter is that array,
   * and all of them, inside the ones it has, where it points to one. Null
   * under two pointers, where `ICTypeRows` holds none.
   */
  private static rowsThrough(
    use: ICTypeRows,
    typedef: ITypedefLink,
  ): ICTypeRows["rows"] | null {
    const sizes = typedef.arrayDimensions;
    if (sizes.length === 0) return use.rows;
    if (use.type.indirection === "") return sizes.slice(1);
    return use.type.indirection === "*" ? [...use.rows, ...sizes] : null;
  }

  /**
   * `current` with the typedef its base names followed: one of an array, where
   * nothing points to it, as the pointer C adjusts a parameter of it to
   */
  private static followed(current: ICType, typedef: ITypedefLink): ICType {
    const next = CTypeIdentity.through(
      current,
      CTypeIdentity.declaredBy(typedef),
    );
    return typedef.arrayDimensions.length > 0 && current.indirection === ""
      ? CTypeIdentity.pointerTo(next)
      : next;
  }

  /** Whether the run can read what a C type spells, its typedefs followed */
  static isRead(type: string, context: ICTypeContext): boolean {
    return (
      CTypeIdentity.resolve(
        CTypeIdentity.parse(type, false, false),
        context,
      ) !== null
    );
  }

  /**
   * A parameter's type as C reads it, whatever the run can name at its end:
   * each typedef followed, and an array one of them declares the pointer C
   * adjusts the parameter to (C11 6.7.6.3p7), so `mac_t` (`typedef uint8_t
   * mac_t[6]`) is `uint8_t*`. An array under a pointer is as const as its
   * elements (6.7.3p9), and a typedef of a function, or of a pointer to one,
   * is not followed.
   */
  static asParameter(
    type: string,
    isConst: boolean,
    symbols: TTypedefLookup | null,
  ): ICType {
    const seen = new Set<string>();
    let current = CTypeIdentity.parse(type, isConst, false);
    while (!seen.has(current.base)) {
      seen.add(current.base);
      const typedef = TypedefChain.link(current.base, symbols);
      if (
        typedef === null ||
        AnonymousStructName.outsideOf(typedef.type).includes("(")
      ) {
        break;
      }
      current = CTypeIdentity.followed(current, typedef);
    }
    return current;
  }

  private static pointerTo(type: ICType): ICType {
    return {
      base: type.base,
      indirection: `${type.indirection}*`,
      levels: [...type.levels, CTypeIdentity.level([], false, false)],
    };
  }

  /**
   * The type a typedef declares, or an array one's element: `typedef const
   * char *const name_t` is a `const char* const`
   */
  private static declaredBy(typedef: ITypedefLink): ICType {
    const type = CTypeIdentity.parse(typedef.type, typedef.isConst, false);
    const last = type.levels.length - 1;
    return {
      ...type,
      levels: type.levels.map((level, index) =>
        index === last
          ? { ...level, isConst: level.isConst || typedef.isConstPointer }
          : level,
      ),
    };
  }

  /**
   * `use` spelled with a typedef whose own type is `inner`: the typedef's
   * levels, then the use's, the qualifiers written on the typedef's name
   * joining its last level. `const SampleRef` is `Sample * const`, the const
   * the pointer's, and `CByte *` (`typedef const uint8_t CByte`) is
   * `const uint8_t *`
   */
  private static through(use: ICType, inner: ICType): ICType {
    const named = inner.levels[inner.levels.length - 1];
    const written = use.levels[0];
    return {
      base: inner.base,
      indirection: inner.indirection + use.indirection,
      levels: [
        ...inner.levels.slice(0, -1),
        {
          isConst: named.isConst || written.isConst,
          isVolatile: named.isVolatile || written.isVolatile,
          isRestrict: named.isRestrict || written.isRestrict,
        },
        ...use.levels.slice(1),
      ],
    };
  }

  /**
   * A base the run can name: C's own spellings, a `<stdint.h>`-family name
   * the compiler's macros define or cnx's own primitives spell, a C or C++
   * symbol a lowered header declares, or a cnx type. Anything else came from a
   * header the run did not lower, or is an alias whose type 1.2 records none of.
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
    const symbol = ForeignTypeFacts.foreignSymbol(context.symbolTable, name);
    if (symbol !== undefined) return symbol.kind !== "type";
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
    return AnonymousStructName.is(text)
      ? text
      : text.replace(/^(?:struct|enum|union)\s+/, "").trim();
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
