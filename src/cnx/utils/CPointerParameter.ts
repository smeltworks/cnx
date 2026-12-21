import type ICParameterInfo from "../types/symbols/c/ICParameterInfo";
import FunctionPointerSpelling from "./FunctionPointerSpelling";
import type ICppParameterInfo from "../types/symbols/cpp/ICppParameterInfo";
import type ITypeAsRead from "../types/symbols/ITypeAsRead";
import type IResolvedSymbols from "../types/IResolvedSymbols";
import type IOperandType from "../types/IOperandType";
import CNX_TO_C_TYPE_MAP from "./constants/TypeMappings";
import TypedefChain from "./TypedefChain";

/** More pointer levels than a typedef chain of any valid header holds */
const MAX_TYPEDEF_HOPS = 8;

/** What following a C or C++ header's typedefs asks of the symbols */
type TTypedefLookup = Pick<IResolvedSymbols, "getCSymbol" | "getCppSymbol">;

/** One spelling of a C type on its typedef chain */
interface ITypeSpelling {
  readonly text: string;
  /**
   * Whether a typedef followed to reach it was declared const (`typedef
   * const char* text_t`, whose `const` 1.3 keeps apart from the type)
   */
  readonly typedefConst: boolean;
  /**
   * Whether the one typedef that names it was declared const: for a pointer
   * spelling (`typedef const char* text_t`), what it points to is const; a
   * `const` on a typedef of that typedef is the pointer's own (#2541)
   */
  readonly namingTypedefConst: boolean;
}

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
    const found: ITypeSpelling[] = [
      { text: type, typedefConst: false, namingTypedefConst: false },
    ];
    let typedefConst = false;
    for (const typedef of TypedefChain.of(type, symbols)) {
      typedefConst ||= typedef.isConst;
      found.push({
        text: typedef.type,
        typedefConst,
        namingTypedefConst: typedef.isConst,
      });
    }
    return found;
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

  /**
   * Whether a pointer parameter takes the address of a value whose C type is
   * `argType`: a `Dev*` handle for a `Dev**` (#895), a `handle_t` for a
   * `handle_t*` (#832), a `text_t` C declares `const char *` for a `const
   * char **`. The parameter is one pointer deeper than the value, each
   * counted through its typedefs (`depthOf`), and names the value's own
   * innermost type, typedefs and struct tags followed: an `int**` takes no
   * `Handler` a C function type parameter holds, and the first overload of
   * `choose(int**)`, `choose(Handler*)` made `&cb` pick `choose(void*)`
   * (Devin, #2746). `valueDepth` is the value's own, from `valueDepth`.
   * 2.2's `&`, 2.1's write through it and the end of a C_NULL check (#2559
   * review) read this one answer.
   */
  static takesAddressOf(
    paramType: string,
    argType: string,
    valueDepth: number,
    symbols: TTypedefLookup | null,
  ): boolean {
    return (
      CPointerParameter.depthOf(paramType, symbols) === valueDepth + 1 &&
      CPointerParameter.sameInnermost(paramType, argType, symbols)
    );
  }

  /**
   * Whether a value of C type `pointerType` points to a `pointee`: the
   * relation `takesAddressOf` reads, from the pointer's side. A `bytes_t` C
   * declares `uint8_t *` points to a `uint8_t`, and a `HandlerPointer`,
   * `uint8_t (*)(int32_t)`, to the C function type `Handler`.
   */
  static pointsTo(
    pointerType: string,
    pointee: string,
    symbols: TTypedefLookup | null,
  ): boolean {
    return CPointerParameter.takesAddressOf(
      pointerType,
      pointee,
      CPointerParameter.depthOf(pointee, symbols),
      symbols,
    );
  }

  /**
   * How many pointers deep a value of C type `argType` is: as its type says
   * (`depthOf`), or as its holder makes it where its type does not say so,
   * `heldDepth`: 1 for a handle or a C function type parameter
   */
  static valueDepth(
    argType: string,
    heldDepth: number,
    symbols: TTypedefLookup | null,
  ): number {
    return Math.max(CPointerParameter.depthOf(argType, symbols), heldDepth);
  }

  /**
   * How many pointers deep a value of C type `type` is, its typedefs
   * followed: `Dev**` is 2, a `TaskHandle_t` C declares `struct Task *` is
   * 1, and a `TaskHandle_t *` 2. A typedef chain is followed for at most
   * `MAX_TYPEDEF_HOPS` pointer levels, which no valid header reaches.
   */
  static depthOf(type: string, symbols: TTypedefLookup | null): number {
    let depth = CPointerParameter.stars(type);
    let name = CPointerParameter.withoutPointers(type);
    for (let hop = 0; hop < MAX_TYPEDEF_HOPS; hop++) {
      const chain = CPointerParameter.spellings(name, symbols);
      const last = chain[chain.length - 1].text;
      if (chain.length === 1 || CPointerParameter.stars(last) === 0) {
        return depth;
      }
      depth += CPointerParameter.stars(last);
      name = CPointerParameter.withoutPointers(last);
    }
    return depth;
  }

  private static stars(type: string): number {
    return type.split("*").length - 1;
  }

  /** A type without its pointers and qualifiers, its `struct` kept */
  private static withoutPointers(type: string): string {
    return TypedefChain.unqualified(type.replaceAll("*", " ")).trim();
  }

  /**
   * Whether two C types name one innermost type, under their pointers and
   * qualifiers: some spelling each has on its typedef chain is the other's.
   * A typedef of a struct reaches its tag on the chain: `Dev` for `typedef
   * struct _dev Dev;` spells `struct _dev`, in a C header and a C++ one.
   */
  private static sameInnermost(
    one: string,
    other: string,
    symbols: TTypedefLookup | null,
  ): boolean {
    const names = (type: string): string[] =>
      CPointerParameter.spellings(
        CPointerParameter.innermost(type),
        symbols,
      ).map((spelling) => CPointerParameter.innermost(spelling.text));
    const theirs = new Set(names(other));
    return names(one).some((name) => theirs.has(name));
  }

  /**
   * A type under its pointers, qualifiers and `struct`/`union` keyword. A
   * pointer to a function, `uint8_t (*)(int32_t)`, is under its pointer the
   * function type a C function typedef records, `uint8_t (int32_t)`, as
   * `depthOf` counts its `(*)` as its one pointer: a `HandlerPointer` is a
   * `Handler*` (#1498 review: `take_slot(handler)` for a `Handler **`
   * passed the pointer, not its address)
   */
  private static innermost(type: string): string {
    const pointer = FunctionPointerSpelling.of(type);
    const under =
      pointer === null ? type : `${pointer.result} ${pointer.parameters}`;
    return CPointerParameter.withoutPointers(under).replace(
      /^(?:struct|union|enum) /,
      "",
    );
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
    if (parameter.isArray) {
      return !CPointerParameter.hasConstElement(parameter);
    }
    // #2541: a typedef of a pointer is the pointer it names
    const type = CPointerParameter.asRead(parameter).type;
    if (CPointerParameter.pointee(type) !== null) {
      return !CPointerParameter.pointsToConst(parameter);
    }
    return (
      type.trim().endsWith("*") &&
      CPointerParameter.storesThroughLast(parameter)
    );
  }

  /**
   * Whether an array parameter's element is itself const, so the callee
   * writes none: C reads the parameter as a pointer to its first element
   * (C11 6.7.6.3p7). A pointer element's leading `const` is what it points
   * to: `const char *names[2]` is `const char **`, whose elements the callee
   * writes, and `char *const names[2]` records its own (#1498 review). Any
   * other element is const as its type says: `const uint8_t data[8]` (#986).
   */
  private static hasConstElement(parameter: TParameter): boolean {
    if (CPointerParameter.isPointerElement(parameter)) {
      return parameter.constPointerElement === true;
    }
    return parameter.isConst || parameter.type.split(/\s+/).includes("const");
  }

  /**
   * The type of the values an array parameter's elements hold, as C reads
   * them (#2205): a pointer element keeps the leading `const` of what it
   * points to, so `const char *const names[2]`'s is `const char*`. Any
   * other element's leading `const` is its own, which `hasConstElement`
   * reads, so `const uint8_t data[8]`'s is `uint8_t`.
   */
  static elementValueType(
    parameter: Pick<TParameter, "type" | "isConst" | "spelledPointer">,
  ): string {
    const read = CPointerParameter.asRead(parameter);
    return CPointerParameter.isPointerElement(parameter) && read.isConst
      ? `const ${read.type}`
      : read.type;
  }

  /** Whether an array parameter's element is a pointer C spells with its `*` */
  private static isPointerElement(
    parameter: Pick<TParameter, "type">,
  ): boolean {
    return parameter.type.trim().endsWith("*");
  }

  /**
   * The parameter spelled so the callee writes nothing through it, which
   * E0900 offers: `const` on what it points to and on each pointer it
   * reaches, `const Device* const*`, with a `volatile` on what it points to
   * kept (`const volatile uint8_t*`). Null for a pointer to a function, for
   * a C++ reference, which binds the object it names (`Handler*&`), for an
   * array, whose `type` is its element's (#1498 review), and for a parameter
   * that is no pointer.
   */
  static constSpelled(parameter: TParameter): string | null {
    if (
      parameter.isFunctionPointer === true ||
      parameter.isArray ||
      ("isReference" in parameter && parameter.isReference === true)
    ) {
      return null;
    }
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
}

export default CPointerParameter;
