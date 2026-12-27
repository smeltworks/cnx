import type ICallbackParameterTaking from "../types/ICallbackParameterTaking";
import type ICParameterInfo from "../types/symbols/c/ICParameterInfo";
import FunctionPointerSpelling from "./FunctionPointerSpelling";
import type ICppParameterInfo from "../types/symbols/cpp/ICppParameterInfo";
import type ITypeAsRead from "../types/symbols/ITypeAsRead";
import type IForeignSymbolLookup from "../types/IForeignSymbolLookup";
import type IOperandType from "../types/IOperandType";
import AnonymousStructName from "./AnonymousStructName";
import CNX_TO_C_TYPE_MAP from "./constants/TypeMappings";
import CTypeIdentity from "./CTypeIdentity";
import ForeignTypeFacts from "./ForeignTypeFacts";
import TypedefChain from "./TypedefChain";
import TypedefParamParser from "./TypedefParamParser";
import type ICType from "./types/ICType";
import type ICTypeContext from "./types/ICTypeContext";
import type IFunctionPointerSpelling from "./types/IFunctionPointerSpelling";
import type IFunctionTypePart from "./types/IFunctionTypePart";
import type TTypeMatch from "./types/TTypeMatch";
import type TTypedefLookup from "./types/TTypedefLookup";

/** More pointer levels than a typedef chain of any valid header holds */
const MAX_TYPEDEF_HOPS = 8;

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
  /** Whether a typedef followed to reach it names a function type (#2774) */
  readonly isFunctionType: boolean;
}

/**
 * A C type's own pointers, and what they point to: a function type's parts
 * where it is one, otherwise the type without its pointers and qualifiers
 */
interface ITypeLayers {
  readonly pointers: number;
  readonly under: string;
  readonly function: IFunctionPointerSpelling | null;
}

/** A C type followed through its typedefs: how deep, and to what */
interface ITypeWalk {
  readonly depth: number;
  /** The type its last pointer points to, which is no pointer */
  readonly innermost: ITypeLayers;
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

  /**
   * A type spelled with its `const`: a parameter's as its header writes it
   * (`const char*`, `TaskHandle`), or as C reads it (`spelledAsRead`). 1.3
   * keeps a leading `const` apart.
   */
  static spelledWithConst(type: Pick<ITypeAsRead, "type" | "isConst">): string {
    return `${type.isConst ? "const " : ""}${type.type.trim()}`;
  }

  /** `asRead`, spelled with its `const`: `const char*` */
  static spelledAsRead(parameter: TParameter): string {
    return CPointerParameter.spelledWithConst(
      CPointerParameter.asRead(parameter),
    );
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
   * Whether a pointer to `pointee` points to an object C types `cType`
   * (`valueType`): one type, whichever of its names each is given by. The
   * header's name is read as the value's type was, its typedefs followed
   * (#1609): a `_widget_t` is a `widget_t` (#958), a `uint8_t` a `byte_t`. A
   * number the target sizes keeps its own name there, so a `uint64_t` is no
   * `size_t` (#1978). 2.1's E0895 and E0970 and 2.2's `&` read this one answer.
   */
  static pointsToA(
    cType: string,
    pointee: string,
    symbols: IForeignSymbolLookup,
  ): boolean {
    if (cType === pointee) return true;
    const read = ForeignTypeFacts.operandType(pointee, symbols, null);
    const typeName = read?.typeName ?? read?.cType ?? null;
    return (
      read !== null &&
      typeName !== null &&
      read.dimensions.length === 0 &&
      CPointerParameter.valueType(read, typeName) === cType
    );
  }

  /**
   * What a parameter of exactly one pointer points to, without qualifiers:
   * `const uint8_t*` is `uint8_t`. Null for anything else.
   */
  static pointee(type: string | undefined): string | null {
    const trimmed = type?.trim() ?? "";
    const unnamed = AnonymousStructName.of(trimmed);
    const own = unnamed?.outside ?? trimmed;
    const star = own.indexOf("*");
    if (star < 0 || star !== own.length - 1) return null;
    if (unnamed !== null) return unnamed.name;
    return own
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
      {
        text: type,
        typedefConst: false,
        namingTypedefConst: false,
        isFunctionType: false,
      },
    ];
    let typedefConst = false;
    for (const typedef of TypedefChain.of(type, symbols)) {
      typedefConst ||= typedef.isConst;
      found.push({
        text: typedef.type,
        typedefConst,
        namingTypedefConst: typedef.isConst,
        isFunctionType: typedef.isFunctionType,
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
   * The innermost types are certainly one (`innermostMatch`): where the run
   * cannot say, the value is passed as it is. 2.2's `&`, 2.1's write
   * through it and the end of a C_NULL check (#2559 review) read this one
   * answer.
   */
  static takesAddressOf(
    paramType: string,
    argType: string,
    valueDepth: number,
    context: ICTypeContext,
  ): boolean {
    return (
      CPointerParameter.depthOf(paramType, context.symbolTable) ===
        valueDepth + 1 &&
      CPointerParameter.innermostMatch(paramType, argType, context) === "match"
    );
  }

  /**
   * #2774, #2777: whether a value of C type `argType`, `valueDepth` pointers
   * deep, or its address, is a pointer parameter's type: the parameter is as
   * deep as the value, or one deeper, and their innermost types are one
   * (`innermostMatch`). "mismatch" where neither can be, so C rejects the
   * value and its address alike: a `Dev` handle for a `Widget **`, or a
   * callback for a pointer to a pointer to another function type.
   */
  static argumentMatch(
    paramType: string,
    argType: string,
    valueDepth: number,
    context: ICTypeContext,
  ): TTypeMatch {
    const symbols = context.symbolTable;
    const parameter = CPointerParameter.walk(paramType, symbols);
    // C converts a pointer to any object to a `void*` (C11 6.3.2.3p1); a
    // pointer to a function is the compiler's own extension
    if (parameter.depth === 1 && parameter.innermost.under === "void") {
      return CPointerParameter.walk(argType, symbols).innermost.function ===
        null
        ? "match"
        : "unknown";
    }
    if (parameter.depth !== valueDepth && parameter.depth !== valueDepth + 1) {
      return "mismatch";
    }
    return CPointerParameter.innermostMatch(paramType, argType, context);
  }

  /**
   * Whether a C type is a pointer to a function, its typedefs followed: a
   * `Callback`, a `Handler*` for a function type `Handler`, `uint8_t
   * (*)(int32_t)`. Such a parameter takes a function, which the callback
   * rules judge (E0879), not a pointer `argumentMatch` compares.
   */
  static isFunctionPointer(
    type: string,
    symbols: TTypedefLookup | null,
  ): boolean {
    return CPointerParameter.functionPointedTo(type, symbols) !== null;
  }

  /**
   * Whether a parameter of a C type takes a function: a pointer to one
   * (`isFunctionPointer`), or a function type itself, `Handler` for `typedef
   * uint8_t Handler(int32_t);`, which C adjusts to that pointer (C11
   * 6.7.6.3p8)
   */
  static takesFunction(type: string, symbols: TTypedefLookup | null): boolean {
    const walked = CPointerParameter.walk(type, symbols);
    return walked.depth <= 1 && walked.innermost.function !== null;
  }

  /**
   * How a function type's parameter takes a cnx parameter of type `own`, both
   * as C reads them (`ICallbackParameterTaking`): through a pointer where it
   * is deeper than `own`, or where `own` is an array's element, since C passes
   * no array. 1.4 asks it of a wired function (`CallbackCompatibility`).
   */
  static taking(
    parameter: IFunctionTypePart,
    own: { readonly type: string; readonly isArray: boolean },
    symbols: TTypedefLookup | null,
  ): ICallbackParameterTaking {
    const type = parameter.type;
    if (
      parameter.isFunctionPointer ||
      CPointerParameter.takesFunction(parameter.key, symbols)
    ) {
      return { by: "function", type };
    }
    const taken = CTypeIdentity.asParameter(
      type ?? parameter.key,
      parameter.isConst,
      symbols,
    ).levels;
    const pointee = taken.at(-2);
    const isPointer =
      own.isArray ||
      taken.length >
        CTypeIdentity.asParameter(own.type, false, symbols).levels.length;
    if (pointee === undefined || !isPointer) return { by: "value", type };
    return { by: pointee.isConst ? "pointer to const" : "pointer", type };
  }

  /**
   * The function type a pointer to a function points to, its typedefs
   * followed: `uint8_t (int32_t, const char*)` for a `Callback`, for a
   * `Handler*` of a function type `Handler`, and for `uint8_t (*)(int32_t,
   * const char*)`. Null for any other type
   */
  static functionPointedTo(
    type: string,
    symbols: TTypedefLookup | null,
  ): IFunctionPointerSpelling | null {
    const walked = CPointerParameter.walk(type, symbols);
    return walked.depth === 1 ? walked.innermost.function : null;
  }

  /**
   * What a pointer type points to, as its header spells it: `Other**`
   * points to `Other*`, a `WidgetSlot` C declares `Widget **` to `Widget*`,
   * and a `Callback` to the function type `uint8_t (int32_t, const char*)`
   */
  static pointeeText(type: string, symbols: TTypedefLookup | null): string {
    for (const spelling of CPointerParameter.spellings(type, symbols)) {
      const text = spelling.text.trim();
      if (text.endsWith("*")) return text.slice(0, -1).trim();
      const pointer = FunctionPointerSpelling.of(text);
      if (pointer !== null) return `${pointer.result} ${pointer.parameters}`;
    }
    return type;
  }

  /**
   * The qualifier a pointer of C type `argType` loses when it is passed for a
   * one-dimensional array `parameter`, which C takes as a pointer to its
   * element: `const` where the callee may write what the value only reads, a
   * `const uint8_t*` for `uint8_t bytes[8]`, and `volatile`. Null for a
   * pointer that loses none, and where the run cannot read both types.
   */
  static lostQualifier(
    argType: string,
    parameter: TParameter,
    context: ICTypeContext,
  ): "const" | "volatile" | null {
    const read = (type: ICType) => CTypeIdentity.resolve(type, context) ?? type;
    const value = read(CTypeIdentity.parse(argType, false, false)).levels;
    const own = CPointerParameter.asRead(parameter);
    const taken = read(
      CTypeIdentity.parse(
        own.type,
        own.isConst,
        true,
        parameter.isVolatile === true,
      ),
    ).levels;
    if (value.length !== taken.length) return null;
    // A pointer element's own `const` is recorded apart from its type
    const element = value.length - 2;
    const lost = (index: number, qualifier: "isConst" | "isVolatile") =>
      value[index][qualifier] &&
      !taken[index][qualifier] &&
      !(
        qualifier === "isConst" &&
        index === element &&
        parameter.constPointerElement === true
      );
    const levels = value.slice(0, -1).map((_, index) => index);
    if (levels.some((index) => lost(index, "isConst"))) return "const";
    return levels.some((index) => lost(index, "isVolatile"))
      ? "volatile"
      : null;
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
    return CPointerParameter.walk(type, symbols).depth;
  }

  /**
   * A C type's pointers, counted through its typedefs, and the type the last
   * of them points to: `Dev**` is two to `struct _dev`, `Same**` two to the
   * function type `Same` names, and a `Callback` one to its function type. A
   * function type ends the walk, since nothing it holds is a pointer of its
   * own (#2774: `Same**` was counted three deep, a `Callback` two).
   */
  private static walk(type: string, symbols: TTypedefLookup | null): ITypeWalk {
    let innermost = CPointerParameter.layersOf(CPointerParameter.spelled(type));
    let depth = innermost.pointers;
    for (
      let hop = 0;
      hop < MAX_TYPEDEF_HOPS && innermost.function === null;
      hop++
    ) {
      const chain = CPointerParameter.spellings(innermost.under, symbols);
      if (chain.length === 1) break;
      innermost = CPointerParameter.layersOf(chain[chain.length - 1]);
      depth += innermost.pointers;
    }
    return { depth, innermost };
  }

  /**
   * A C type's own pointers and what they point to: `Dev**` is two pointers
   * to `Dev`, and `uint8_t (*)(int32_t)` one to the function type `uint8_t
   * (int32_t)`. A spelling its typedef declares a function type is no
   * pointer, whatever its result and its parameters hold.
   */
  private static layersOf(spelling: ITypeSpelling): ITypeLayers {
    const functionType = spelling.isFunctionType
      ? FunctionPointerSpelling.ofFunctionType(spelling.text)
      : null;
    if (functionType !== null) {
      return {
        pointers: 0,
        under: spelling.text,
        function: CPointerParameter.withTypedefConst(functionType, spelling),
      };
    }
    const pointer = FunctionPointerSpelling.of(spelling.text);
    if (pointer !== null) {
      const function_ = CPointerParameter.withTypedefConst(pointer, spelling);
      return {
        pointers: 1,
        under: `${function_.result} ${function_.parameters}`,
        function: function_,
      };
    }
    return {
      pointers: CPointerParameter.stars(spelling.text),
      under: CPointerParameter.withoutPointers(spelling.text),
      function: null,
    };
  }

  /**
   * A function type a typedef names, with the `const` 1.3 keeps apart from
   * the typedef's type: it is the result's, `typedef const char*
   * (*label_fn)(void)` returns a `const char*` (#1498)
   */
  private static withTypedefConst(
    type: IFunctionPointerSpelling,
    spelling: ITypeSpelling,
  ): IFunctionPointerSpelling {
    return spelling.namingTypedefConst
      ? { ...type, result: `const ${type.result}` }
      : type;
  }

  /** A type as written, which no typedef was followed to reach */
  private static spelled(type: string): ITypeSpelling {
    return {
      text: type,
      typedefConst: false,
      namingTypedefConst: false,
      isFunctionType: false,
    };
  }

  private static stars(type: string): number {
    return AnonymousStructName.outsideOf(type).split("*").length - 1;
  }

  /** A type without its pointers and qualifiers, its `struct` kept */
  private static withoutPointers(type: string): string {
    return (
      AnonymousStructName.of(type)?.name ??
      TypedefChain.unqualified(type.replaceAll("*", " ")).trim()
    );
  }

  /**
   * #2774, #2777: whether two C types name one innermost type, under their
   * pointers and qualifiers. Where some spelling each has on its typedef
   * chain is the other's, they do: a typedef of a struct reaches its tag on
   * the chain, `Dev` for `typedef struct _dev Dev;` spells `struct _dev`, in
   * a C header and a C++ one. Otherwise C type identity decides
   * (`CTypeIdentity`): two function types by their results and parameters,
   * a function type and any type the run can name are two, and two other
   * types are one where their names denote one type.
   */
  private static innermostMatch(
    one: string,
    other: string,
    context: ICTypeContext,
  ): TTypeMatch {
    const symbols = context.symbolTable;
    if (CPointerParameter.sameInnermost(one, other, symbols)) return "match";
    const ones = CPointerParameter.walk(one, symbols).innermost;
    const others = CPointerParameter.walk(other, symbols).innermost;
    if (ones.function !== null && others.function !== null) {
      return CTypeIdentity.sameFunctionType(
        ones.function,
        others.function,
        context,
      );
    }
    if (ones.function !== null || others.function !== null) {
      const plain = ones.function === null ? ones : others;
      return CPointerParameter.isNoFunction(plain, context)
        ? "mismatch"
        : "unknown";
    }
    return CTypeIdentity.same(
      CTypeIdentity.parse(ones.under, false, false),
      CTypeIdentity.parse(others.under, false, false),
      context,
    );
  }

  /**
   * Whether the run knows a type a walk ended at is no function type: one
   * tagged `struct`, `union` or `enum`, or one it can name
   * (`CTypeIdentity.resolve`). A name no lowered header declares may be a
   * typedef of one.
   */
  private static isNoFunction(
    layers: ITypeLayers,
    context: ICTypeContext,
  ): boolean {
    return (
      /^(?:struct|union|enum)\s/.test(layers.under) ||
      CTypeIdentity.isRead(layers.under, context)
    );
  }

  /**
   * Whether two C types name one innermost type by their spellings: some
   * spelling each has on its typedef chain is the other's
   */
  private static sameInnermost(
    one: string,
    other: string,
    symbols: TTypedefLookup | null,
  ): boolean {
    const theirs = new Set(CPointerParameter.innermostNames(other, symbols));
    return CPointerParameter.innermostNames(one, symbols).some((name) =>
      theirs.has(name),
    );
  }

  /**
   * The names a type's innermost type goes by: its own, then what each
   * typedef on its chain spells. A function type goes by its identity, which
   * names no typedef to follow.
   */
  private static innermostNames(
    type: string,
    symbols: TTypedefLookup | null,
  ): string[] {
    const own = CPointerParameter.layersOf(CPointerParameter.spelled(type));
    if (own.function !== null) return [CPointerParameter.innermost(own)];
    return CPointerParameter.spellings(
      CPointerParameter.innermost(own),
      symbols,
    ).map((spelling) =>
      CPointerParameter.innermost(CPointerParameter.layersOf(spelling)),
    );
  }

  /**
   * A type under its pointers, qualifiers and `struct`/`union` keyword. A
   * pointer to a function, `uint8_t (*)(int32_t)`, is under its pointer the
   * function type a C function typedef records, `uint8_t (int32_t)`, as
   * `depthOf` counts its `(*)` as its one pointer: a `HandlerPointer` is a
   * `Handler*` (#1498 review: `take_slot(handler)` for a `Handler **`
   * passed the pointer, not its address). A function type is its identity,
   * every parameter's qualifiers kept but its own (#2774: `Other`, of
   * `char*`, was the function type of a callback of `const char*`).
   */
  private static innermost(layers: ITypeLayers): string {
    if (layers.function !== null) {
      return TypedefParamParser.functionIdentity(
        layers.function.result,
        layers.function.parameters,
      );
    }
    return AnonymousStructName.is(layers.under)
      ? layers.under
      : layers.under.replace(/^(?:struct|union|enum) /, "");
  }

  /**
   * Whether a callee may store through a pointer parameter's last `*`: not
   * through `const getter_t *`, whose `const` a header's parameter records
   * on `isConst`, nor `FILE * const *`. `isConst` is the innermost pointee's,
   * so for `const char **` the callee may still store a `char *`.
   */
  static storesThroughLast(parameter: TParameter): boolean {
    if (parameter.isFunctionPointer === true) return false;
    const type = AnonymousStructName.outsideOf(
      CPointerParameter.asRead(parameter).type,
    );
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
    const own = AnonymousStructName.outsideOf(read.type);
    return (
      read.isConst ||
      own
        .slice(0, Math.max(own.indexOf("*"), 0))
        .split(/\s+/)
        .includes("const")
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
    return (
      parameter.isConst ||
      AnonymousStructName.outsideOf(parameter.type)
        .split(/\s+/)
        .includes("const")
    );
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
   * array, whose `type` is its element's (#1498 review), for a pointer to a
   * struct with no name, which C has no const spelling of (#1609), and for a
   * parameter that is no pointer.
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
    if (AnonymousStructName.of(type) !== null) return null;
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
