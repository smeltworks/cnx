import type IArrayTypedef from "../types/IArrayTypedef";
import type IResolvedSymbols from "../types/IResolvedSymbols";
import UnreadBitWidth from "./UnreadBitWidth";
import AnonymousStructName from "./AnonymousStructName";
import ESourceLanguage from "./types/ESourceLanguage";
import type TTypeInfo from "../types/TTypeInfo";
import TYPE_WIDTH from "../types/TYPE_WIDTH";
import LengthProperty from "./LengthProperty";
import BareOperand from "./BareOperand";
import type TCSymbol from "../types/symbols/c/TCSymbol";
import type TCppSymbol from "../types/symbols/cpp/TCppSymbol";
import type IForeignSymbolLookup from "../types/IForeignSymbolLookup";
import type IHeaderFieldReading from "../types/IHeaderFieldReading";
import type IHeaderTypeReading from "../types/IHeaderTypeReading";
import type IOperandType from "../types/IOperandType";
import type ITargetDescription from "../types/ITargetDescription";
import type TEssentialCategory from "../types/TEssentialCategory";
import type IStructFieldInfo from "../types/symbols/IStructFieldInfo";
import type THeaderTypeReader from "../types/THeaderTypeReader";
import type TSystemHeader from "../types/TSystemHeader";
import HeaderReading from "./HeaderReading";
import CFunctionType from "./CFunctionType";
import ForeignSymbol from "./ForeignSymbol";
import FunctionPointerSpelling from "./FunctionPointerSpelling";

/** What a C spelling says of an operand: its name, category and width */
type TForeignElement = Pick<
  IOperandType,
  | "typeName"
  | "category"
  | "bitWidth"
  | "structTypeName"
  | "handleTypeName"
  | "cppClass"
>;

/** An integer whose width its spelling fixes: `uint8_t`, `int_least16_t` */
const FIXED_INTEGER = /^(u?)int(?:_least)?(8|16|32|64)_t$/;

/** `bool` and `_Bool`, whose width C leaves to the implementation */
const BOOLEAN: TForeignElement = {
  typeName: "bool",
  category: "boolean",
  bitWidth: null,
  structTypeName: null,
  handleTypeName: null,
};

/**
 * A C type the language knows by name, and the system header that declares
 * it, null for one of C's own spellings
 */
type TKnownSpelling = {
  readonly element: TForeignElement;
  readonly header: TSystemHeader | null;
};

/**
 * One hop of a typedef walk: the element a spelling names, or the typedef it
 * names, which the walk follows.
 */
type TTypedefHop =
  | { readonly element: TForeignElement }
  /** A type no value has, where the walk ends: `void`, or a function type */
  | { readonly noValue: "void" | "function" }
  /** A C pointer or a C++ reference, where the walk ends: cnx reads no target */
  | { readonly pointer: true }
  | {
      readonly aliases: string;
      readonly dimensions: ReadonlyArray<number | string>;
    };

/** The essential categories of a number: an integer's two, and floating */
const NUMBER_CATEGORIES: ReadonlySet<TEssentialCategory> = new Set([
  "signed",
  "unsigned",
  "floating",
]);

/**
 * What cnx may read of a C or C++ header symbol's type.
 *
 * Two readers, one owner:
 *
 * - the operand typer's, `operandType` and the members built on it: a
 *   header value's essential category and width, from its spelling and the
 *   run's target (#1668, R4). Every pass types operands through it.
 * - render's declared type info, `variableType`: a struct global's type, a
 *   pointer to one included (#978: `font_t* g` is read through `->`), which
 *   the operand typer deliberately leaves untyped, and a floating scalar.
 *
 * A floating answer is given in cnx spelling (`f32`/`f64`), so no caller has
 * to know that `float` and `double` are floating too.
 */
class ForeignTypeFacts {
  /** Typedef hops followed before giving up, so a cycle cannot loop. */
  private static readonly MAX_TYPEDEF_HOPS = 8;

  /**
   * The type cnx may use for a C or C++ header variable: its struct type
   * (through one pointer, #978), or its floating type. Null for anything
   * else, including arrays and pointers of a floating type.
   *
   * #1760 review: the floating type is the operand typer's, from the
   * target's data model -- a `double` is f32 on AVR. This read `float` and
   * `double` by spelling, a second answer to one question, and the two
   * disagreed wherever `double` is not 64 bits.
   */
  static variableType(
    symbolTable: IResolvedSymbols,
    name: string,
    target: ITargetDescription | null,
  ): string | null {
    const symbol = ForeignTypeFacts.foreignSymbol(symbolTable, name);
    if (symbol?.kind !== "variable" || !symbol.type) return null;

    const baseType = ForeignTypeFacts.stripOnePointer(
      ForeignTypeFacts.unqualified(symbol.type),
    );
    if (ForeignTypeFacts.isStruct(symbolTable, baseType)) return baseType;
    // The struct question is asked once, above. A second helper used to ask
    // it again of the same type, an arm that could never answer.
    if (symbol.isArray || symbol.type.endsWith("*")) return null;
    const operand = ForeignTypeFacts.operandType(
      symbol.type,
      symbolTable,
      target,
    );
    return operand?.category === "floating" ? operand.typeName : null;
  }

  /**
   * A header variable's declared type in the shape 2.2 and render read,
   * where cnx may use its type at all (#978, #1668): a struct global, or
   * a floating scalar.
   *
   * #1760 review: asked of the headers alone. It came from a reader that
   * tried a bare-name cnx lookup first, so a scope member of the same
   * name answered for the header's variable -- `speed +<- 300` on a header
   * `uint32_t` was clamped at the member's u8 -- and that asked C only, so a
   * C++ header's variable had no type.
   */
  static variableTypeInfo(
    symbolTable: IResolvedSymbols,
    name: string,
    target: ITargetDescription | null,
  ): TTypeInfo | undefined {
    const type = ForeignTypeFacts.variableType(symbolTable, name, target);
    const symbol = ForeignTypeFacts.foreignSymbol(symbolTable, name);
    if (type === null || symbol?.kind !== "variable") return undefined;
    const isPointer = symbol.type.endsWith("*");
    return {
      baseType: type,
      bitWidth: TYPE_WIDTH[type] ?? 0,
      isArray: symbol.isArray || false,
      isConst: symbol.isConst || false,
      isPointer,
      isHeaderPointer: isPointer,
    };
  }

  /**
   * A header symbol by name: C first, then C++ (a `.hpp` in `--cpp` mode).
   * Both carry the same `kind` and `type` string for the shapes read here.
   */
  /**
   * The C++ symbols a written path names under `owner` (undefined at file
   * scope), member by member: each step asks for the next member of the
   * stored name the last step found, so nothing spells `A::B` (#2116).
   */
  static cppPath(
    lookup: Pick<IForeignSymbolLookup, "getCppMembers">,
    owner: string | undefined,
    path: readonly string[],
  ): TCppSymbol[] {
    let found = lookup.getCppMembers(owner, path[0]);
    for (const member of path.slice(1)) {
      const scope = found[0];
      if (scope === undefined) return [];
      found = lookup.getCppMembers(scope.name, member);
    }
    return found;
  }

  static foreignSymbol(
    lookup: Pick<IForeignSymbolLookup, "getCSymbol" | "getCppSymbol">,
    name: string,
  ): TCSymbol | TCppSymbol | undefined {
    return ForeignSymbol.of(lookup, name);
  }

  /**
   * ADR-030 / #958: whether a type is a C handle -- an incomplete (opaque) or
   * typedef struct type from a C header, which cnx only ever holds through
   * a pointer. `DeclaredPointer.of`'s first arm, the walk that types a
   * header's value, and `TranspileState.isHeldThroughPointer`, which every
   * other declaration site asks: one predicate, so a declaration's
   * pointer-ness and the sites that ask about its type cannot differ.
   */
  static isHandleType(
    cType: string,
    foreign: Pick<IForeignSymbolLookup, "isOpaqueType">,
  ): boolean {
    return foreign.isOpaqueType(cType);
  }

  /**
   * A header struct, or an opaque (incomplete) one -- the one predicate. A
   * struct a header writes with no name is one by its spelling (#2602): a
   * parameter's has no other record, and no value can be passed to it
   */
  private static isStruct(lookup: IForeignSymbolLookup, type: string): boolean {
    return (
      lookup.isOpaqueType(type) ||
      lookup.getStructFields(type) !== undefined ||
      AnonymousStructName.is(type)
    );
  }

  /**
   * What a C pointer type points at: `font_t*` is `font_t`. One level only
   * (#1435's review): stripping every `*` made `Dev**` claim to be a `Dev*`,
   * and a call site took its address for a `Dev**` parameter -- a `Dev***`.
   * One level leaves `Dev*`, which is no struct, so a pointer to a pointer
   * gets no answer here and its reader asks the declared C type. String
   * operations, not a regex, which SonarCloud flags for ReDoS (S5852).
   */
  private static stripOnePointer(type: string): string {
    return type.endsWith("*") ? type.slice(0, -1).trim() : type;
  }

  /**
   * #1668 (R4): a C or C++ value's operand type, from its declared spelling
   * and the run's target.
   *
   * The spelling is matched against the C types the language knows at EVERY
   * hop of the typedef walk, before the typedef is followed. Headers are
   * preprocessed with a toolchain chosen independently of the target, so
   * `uint32_t -> __uint32_t -> unsigned int` would otherwise take `int`'s
   * width from the wrong platform; the fixed-width name is fixed.
   *
   * - integers: category from the C type, width from `target` (the
   *   `intN_t` family is always N; `int_fastN_t` and `intmax_t` are the C
   *   library's choice, so their width is unknown);
   * - `char` is character, `_Bool`/`bool` Boolean, a C or C++ enum enum;
   * - `float`/`double`/`long double` floating, at the target's widths;
   * - a struct keeps its name, for field access;
   * - an array keeps its dimensions whatever its element (#978), so a
   *   subscript on it stays element access; a pointer is untyped.
   *
   * @param dimensions the declaration's array dimensions, if it is an array
   */
  static operandType(
    cType: string,
    lookup: IForeignSymbolLookup,
    target: ITargetDescription | null,
    dimensions: ReadonlyArray<number | string> = [],
  ): IOperandType | null {
    // #1498, #2543: a function pointer, through any typedefs, or an array of
    // them, holds a function -- a header's variable, a C parameter, a cnx
    // declaration of a header's typedef alike
    if (CFunctionType.functionPointedTo(cType, lookup) !== null) {
      return ForeignTypeFacts.cFunctionPointerValue(cType, dimensions);
    }
    return ForeignTypeFacts.operandOf(
      ForeignTypeFacts.elementOf(cType, lookup, target),
      dimensions,
    );
  }

  /**
   * ADR-029: the cnx number a C type is as one value, by `operandType`: `u32`
   * for an `unsigned long` of 32 bits and for a `uint32_t` alike, `f32` for a
   * `double` of 32. Null for any other type -- a pointer, an array, a struct,
   * an enum, a `char`, a `bool` -- and for a number of a width cnx names no
   * type for. Two C types of one cnx number hold the same values, so either
   * converts to the other with none lost.
   */
  static numberTypeName(
    cType: string,
    lookup: IForeignSymbolLookup,
    target: ITargetDescription | null,
  ): string | null {
    const operand = ForeignTypeFacts.operandType(cType, lookup, target);
    if (operand === null || operand.dimensions.length > 0) return null;
    return NUMBER_CATEGORIES.has(operand.category) ? operand.typeName : null;
  }

  /**
   * #2531: a header's type named in a cnx declaration, as `lookup` -- the
   * headers of the file that wrote the declaration -- reads it, for 1.4 to
   * record on the settled type. Every fact a reader asks of the type is
   * taken here, so no reader looks the name up again among its own headers.
   */
  static reading(
    name: string,
    lookup: IForeignSymbolLookup,
    target: ITargetDescription | null,
  ): IHeaderTypeReading {
    return ForeignTypeFacts.readingIn(name, lookup, target, new Set());
  }

  /** `reading`, inside the structs `visiting` reads the fields of */
  private static readingIn(
    name: string,
    lookup: IForeignSymbolLookup,
    target: ITargetDescription | null,
    visiting: ReadonlySet<string>,
  ): IHeaderTypeReading {
    const walked = ForeignTypeFacts.elementOf(name, lookup, target);
    const element = walked?.element ?? null;
    const each =
      walked !== null && walked.dimensions.length > 0 && walked.named !== null
        ? ForeignTypeFacts.readingIn(walked.named, lookup, target, visiting)
        : null;
    // An array typedef's element is read in `each`, fields and all, which
    // a reader reaches through `HeaderReading.elementOf`
    const fields =
      each === null
        ? ForeignTypeFacts.fieldsOf(element, lookup, target, visiting)
        : null;
    return {
      element,
      dimensions: walked?.dimensions ?? [],
      ...(walked?.arrayTypedef !== undefined && {
        arrayTypedef: walked.arrayTypedef,
      }),
      volatile: walked?.volatile ?? false,
      spelling: walked?.spelling ?? null,
      named: walked?.named ?? null,
      bits: ForeignTypeFacts.typeBits(name, lookup, target),
      fieldCount: ForeignTypeFacts.fieldCount(name, lookup),
      namesStruct: ForeignTypeFacts.namesStruct(element, lookup),
      noValue: walked?.noValue ?? null,
      pointer: walked?.pointer ?? false,
      call: ForeignTypeFacts.callReading(name, [], lookup, target, visiting),
      fields,
      membersListed:
        fields !== null &&
        ForeignTypeFacts.membersListed(element?.typeName ?? null, lookup),
      isUnion:
        element?.typeName != null &&
        lookup.getStructLayout(element.typeName) === "union",
      declaration:
        fields === null || element?.typeName == null
          ? null
          : lookup.getStructDeclaration(element.typeName),
      header:
        fields === null || element?.typeName == null
          ? null
          : lookup.getStructHeader(element.typeName),
      each,
    };
  }

  /** `isStructType` of a walk's element */
  private static namesStruct(
    element: TForeignElement | null,
    lookup: IForeignSymbolLookup,
  ): boolean {
    const typeName = element?.typeName ?? null;
    return typeName !== null && ForeignTypeFacts.isStruct(lookup, typeName);
  }

  /** Whether the struct a walk names lists every member it declares */
  private static membersListed(
    structName: string | null,
    lookup: IForeignSymbolLookup,
  ): boolean {
    return structName !== null && lookup.structMembersListed(structName);
  }

  /**
   * The fields of the struct a walk names, each read in the same headers;
   * null for an element that is no struct, and for a struct already being
   * read, which only a tag and a typedef sharing a name can hold again (see
   * `structBits`); and for a struct the headers declare no fields of
   */
  private static fieldsOf(
    element: TForeignElement | null,
    lookup: IForeignSymbolLookup,
    target: ITargetDescription | null,
    visiting: ReadonlySet<string>,
  ): ReadonlyArray<IHeaderFieldReading> | null {
    const structName = element?.typeName ?? null;
    const fields =
      structName === null ? undefined : lookup.getStructFields(structName);
    if (structName === null || fields === undefined) return null;
    if (visiting.has(structName)) return null;
    const inside = new Set(visiting).add(structName);
    return [...fields].map(([name, info]) => ({
      name,
      info,
      type: ForeignTypeFacts.readingIn(info.type, lookup, target, inside),
      call: ForeignTypeFacts.callReading(
        info.type,
        info.arrayDimensions ?? [],
        lookup,
        target,
        inside,
      ),
    }));
  }

  /**
   * What calling a value of `cType` gives, read in the same headers: a
   * function-pointer field's, or a function-pointer typedef's
   */
  private static callReading(
    cType: string,
    dimensions: ReadonlyArray<number | string>,
    lookup: IForeignSymbolLookup,
    target: ITargetDescription | null,
    visiting: ReadonlySet<string>,
  ): IHeaderTypeReading | null {
    const result = ForeignTypeFacts.callResultOf(cType, dimensions, lookup);
    return result === undefined
      ? null
      : ForeignTypeFacts.readingIn(result, lookup, target, visiting);
  }

  /**
   * `operandType` of a recorded reading (#2531), the declaration's own
   * dimensions leading: what the file that wrote the type reads it as. A
   * struct keeps the reading, so its fields are read from it too.
   */
  static readOperand(
    reading: IHeaderTypeReading,
    dimensions: ReadonlyArray<number | string>,
  ): IOperandType | null {
    return ForeignTypeFacts.withReading(
      ForeignTypeFacts.operandOf(reading, dimensions),
      reading,
    );
  }

  /**
   * A recorded field's value (#2531): its type with its own dimensions
   * leading, and a bit-field's declared width, by the rule `fieldOperand`
   * types a field this file's headers declare
   */
  static readField(field: IHeaderFieldReading): IOperandType | null {
    return (
      ForeignTypeFacts.readFunctionPointer(
        field.info.type,
        field.type,
        field.info.arrayDimensions ?? [],
      ) ??
      ForeignTypeFacts.withReading(
        ForeignTypeFacts.fieldValue(field.info, field.type),
        field.type,
      )
    );
  }

  /**
   * #1498: a value of a header's function-pointer type, through as many
   * typedefs as it takes, or an array of them, holds a function, and a call
   * through it gives the result its reading records; null for a reading of
   * any other type
   */
  static readFunctionPointer(
    typeName: string,
    reading: IHeaderTypeReading,
    dimensions: ReadonlyArray<number | string>,
  ): IOperandType | null {
    return reading.call === null
      ? null
      : {
          ...ForeignTypeFacts.cFunctionPointerValue(typeName, dimensions),
          header: reading,
        };
  }

  /**
   * What calling a recorded function-pointer field gives (#2531), as
   * `fieldCallOperand`: undefined for a field that is no function pointer
   */
  static readCall(field: IHeaderFieldReading): IOperandType | null | undefined {
    return field.call === null
      ? undefined
      : ForeignTypeFacts.readOperand(field.call, []);
  }

  /**
   * A value a recorded reading types carries it, for a member step and a
   * length to read instead of this file's headers: its element's, through
   * an array typedef, as the value's dimensions already hold the typedef's
   */
  private static withReading(
    operand: IOperandType | null,
    reading: IHeaderTypeReading,
  ): IOperandType | null {
    return operand === null
      ? operand
      : { ...operand, header: HeaderReading.elementOf(reading) };
  }

  /**
   * The header struct a value is, as ADR-058 measures it (#1975): its
   * fields' bits together, null where cnx fixes none, and its field count,
   * null for a layout. As `HeaderReading` reads the value's type (#2531);
   * undefined for a value of no header struct with fields.
   */
  static headerStructOf(
    t: Pick<IOperandType, "typeName" | "header">,
    read: THeaderTypeReader,
  ): Pick<IHeaderTypeReading, "bits" | "fieldCount"> | undefined {
    const reading = HeaderReading.of(t, t.typeName, read);
    return reading === null || reading.fields === null ? undefined : reading;
  }

  private static operandOf(
    walked: Pick<
      IHeaderTypeReading,
      | "element"
      | "dimensions"
      | "arrayTypedef"
      | "volatile"
      | "spelling"
      | "pointer"
    > | null,
    dimensions: ReadonlyArray<number | string>,
  ): IOperandType | null {
    const element = walked?.element ?? null;
    // The declaration's own dimensions lead: `vec3 gv[2]` is `float[2][3]`
    const allDimensions = [...dimensions, ...(walked?.dimensions ?? [])];
    if (element === null && allDimensions.length === 0) {
      return null;
    }
    return {
      typeName: null,
      category: "none",
      bitWidth: null,
      ...element,
      cType: walked?.spelling ?? null,
      dimensions: allDimensions,
      stringCapacity: null,
      enumTypeName: null,
      bitmapTypeName: null,
      structTypeName: element?.structTypeName ?? null,
      handleTypeName: element?.handleTypeName ?? null,
      callbackTypeName: null,
      overflow: null,
      overflowBounds: null,
      // #1760 review: a volatile header value's read has a side effect, so a
      // saturating cast of it reads it once, through its helper
      hasSideEffect: walked?.volatile ?? false,
      volatileAccess: walked?.volatile ?? false,
      signChosenByCompiler: false,
      bitWidthUnread: false,
      form: { kind: "foreign", indeterminate: false },
      binding: null,
      ...(walked?.pointer === true && { cPointer: true }),
      ...(walked?.arrayTypedef !== undefined && {
        arrayTypedef: walked.arrayTypedef,
      }),
    };
  }

  /**
   * Whether `name` is a C or C++ type: one of C's own (`uint32_t`, `size_t`,
   * `unsigned int` -- known by spelling, as `operandType` knows them), or a
   * typedef, struct, class or enum a header declares. A name that is
   * neither is not a header's type, whatever a cnx declaration spelled.
   */
  static isForeignType(
    name: string,
    lookup: IForeignSymbolLookup,
    target: ITargetDescription | null,
  ): boolean {
    if (ForeignTypeFacts.knownSpelling(name, target) !== undefined) return true;
    const kinds = new Set(["type", "struct", "class", "enum"]);
    const c = lookup.getCSymbol(name);
    const cpp = lookup.getCppSymbol(name);
    return (
      (c !== undefined && kinds.has(c.kind)) ||
      (cpp !== undefined && kinds.has(cpp.kind)) ||
      lookup.isOpaqueType(name)
    );
  }

  /** A C variable (C first, then C++): `name` as a header declares it */
  static variableOperand(
    name: string,
    lookup: IForeignSymbolLookup,
    target: ITargetDescription | null,
  ): IOperandType | null {
    const symbol = ForeignTypeFacts.foreignSymbol(lookup, name);
    if (symbol?.kind !== "variable" || !symbol.type) return null;
    return ForeignTypeFacts.operandType(
      ForeignTypeFacts.inNamespaceOf(symbol, symbol.type, lookup),
      lookup,
      target,
      symbol.isArray ? (symbol.arrayDimensions ?? [""]) : [],
    );
  }

  /**
   * A type spelled inside a C++ namespace, as C++ looks it up: `PS` in
   * `namespace NS` is `NS::PS` when NS declares one, else the enclosing
   * namespace's, out to the global one. A variable records its type as
   * written (#1668 review: `NS.nps.pf` was untyped). Each scope is asked for
   * its member by (scope, name) and the walk climbs through each scope's
   * stored parent, so no `NS::PS` is split or spelled (#2116).
   */
  private static inNamespaceOf(
    variable: TCSymbol | TCppSymbol,
    type: string,
    lookup: IForeignSymbolLookup,
  ): string {
    const spelling = ForeignTypeFacts.spellingOf(type);
    let scope =
      variable.sourceLanguage === ESourceLanguage.Cpp
        ? variable.parent
        : undefined;
    while (scope !== undefined) {
      const named = lookup
        .getCppMembers(scope, spelling)
        .find(
          (symbol) =>
            symbol.kind === "type" ||
            symbol.kind === "struct" ||
            symbol.kind === "class" ||
            symbol.kind === "enum",
        );
      if (named !== undefined) return named.name;
      scope = lookup.getCppSymbol(scope)?.parent;
    }
    return type;
  }

  /**
   * A field's value from the walk of its type: the type with the field's own
   * dimensions leading, and a bit-field's declared width. The one rule for a
   * field this file's headers declare and a recorded one (#2531).
   */
  private static fieldValue(
    info: IStructFieldInfo,
    walked: Pick<
      IHeaderTypeReading,
      | "element"
      | "dimensions"
      | "arrayTypedef"
      | "volatile"
      | "spelling"
      | "named"
      | "pointer"
    > | null,
  ): IOperandType | null {
    if (!info.type) return null;
    const typed = ForeignTypeFacts.operandOf(
      walked,
      info.arrayDimensions ?? [],
    );
    const width = ForeignTypeFacts.bitFieldWidth(info);
    if (typed === null || width === undefined) return typed;
    const signChosenByCompiler = ForeignTypeFacts.signChosenByCompiler(
      typed,
      walked?.named ?? null,
    );
    // A width cnx cannot read gives the field no range (#2494)
    return {
      ...typed,
      bitWidth: width,
      signChosenByCompiler,
      bitWidthUnread: width === null,
      ...(width === null && {
        bitWidthUnreadWhy: info.bitWidthUnread ?? UnreadBitWidth.unreadable(),
      }),
    };
  }

  /**
   * ADR-072 ruling 20: C lets the compiler choose whether a bit-field is
   * signed when its type, typedefs followed, says neither `signed` nor
   * `unsigned` (C11 6.7.2p5), and `-funsigned-bitfields` changes the choice.
   * `int32_t` is one: cnx reads it by name, and newlib spells it `long int`.
   */
  private static signChosenByCompiler(
    t: IOperandType,
    named: string | null,
  ): boolean {
    if (t.category !== "signed" && t.category !== "character") return false;
    return named === null || !named.split(" ").includes("signed");
  }

  /**
   * #1975 review (owner ruling): a bit-field holds its declared width, as a
   * cnx bitmap field does -- `uint32_t a : 3` is 3 bits, not its storage
   * type's 32. Null for a width cnx could not read (#2494: 1.4 settles an
   * expression or macro it can); undefined for a field that is no bit-field.
   */
  static bitFieldWidth(info: IStructFieldInfo): number | null | undefined {
    if (info.bitWidth === undefined) return undefined;
    return typeof info.bitWidth === "number" ? info.bitWidth : null;
  }

  /**
   * ADR-058 for a header's struct (#1975, owner ruling): its fields' bits
   * together, without C padding, as a cnx struct's are -- `struct { uint32_t
   * a; uint8_t b; }` is 40 bits where C stores 64. Null when a field has no
   * width cnx fixes: a pointer (cnx has none), or a type it does not read;
   * and for a union or a struct with a bit-field, whose fields do not each
   * hold their own bits (#1975 review).
   */
  static structBits(
    structName: string,
    lookup: IForeignSymbolLookup,
    target: ITargetDescription | null,
    visiting: ReadonlySet<string> = new Set(),
  ): number | null {
    const fields = lookup.getStructFields(structName);
    if (fields === undefined) return null;
    // A union's fields share their bits, a bit-field's are C's to pack, and a
    // struct that holds itself (a tag and typedef sharing a name) has no end
    if (lookup.getStructLayout(structName) !== null) return null;
    if (visiting.has(structName)) return null;
    const inside = new Set(visiting).add(structName);
    let bits = 0;
    for (const info of fields.values()) {
      const field = ForeignTypeFacts.operandType(
        info.type,
        lookup,
        target,
        info.arrayDimensions ?? [],
      );
      const fieldBits =
        field === null
          ? null
          : LengthProperty.of(
              "bit_length",
              field.dimensions,
              ForeignTypeFacts.elementBits(field, lookup, target, inside),
            );
      if (fieldBits === null) return null;
      bits += fieldBits;
    }
    return bits;
  }

  /**
   * ADR-058's `.type_element_count` of a header's struct, its field count as a
   * cnx struct's is (#1535); null where its layout has no length either
   * (#1975 review: `Cfg.type_element_count` was E0867, `Point.type_element_count` 2).
   */
  static fieldCount(
    structName: string,
    lookup: IForeignSymbolLookup,
  ): number | null {
    const fields = lookup.getStructFields(structName);
    return fields === undefined || lookup.getStructLayout(structName) !== null
      ? null
      : fields.size;
  }

  /**
   * One element's bits of a header's C type, `uint16_t` or a header struct
   * (`structBits`); null for a type cnx fixes no width of. 1.4 folds a
   * header's length properties with this, as render measures them (#2076).
   */
  static typeBits(
    cType: string,
    lookup: IForeignSymbolLookup,
    target: ITargetDescription | null,
  ): number | null {
    const typed = ForeignTypeFacts.operandType(cType, lookup, target);
    return typed === null
      ? null
      : LengthProperty.of(
          "bit_length",
          typed.dimensions,
          ForeignTypeFacts.elementBits(typed, lookup, target),
        );
  }

  /** The bits of one element of a typed header value */
  private static elementBits(
    typed: IOperandType,
    lookup: IForeignSymbolLookup,
    target: ITargetDescription | null,
    visiting: ReadonlySet<string> = new Set(),
  ): number | null {
    if (typed.bitWidth !== null) return typed.bitWidth;
    if (typed.typeName === null) return null;
    return (
      TYPE_WIDTH[typed.typeName] ??
      ForeignTypeFacts.structBits(typed.typeName, lookup, target, visiting)
    );
  }

  /**
   * #1498: a header's function as a value, or a value of a header's
   * function-pointer type (#2065, #2543), named by the function or by the
   * pointer's C type; an array of function pointers keeps its dimensions
   */
  static cFunctionPointerValue(
    typeName: string,
    dimensions: ReadonlyArray<number | string> = [],
  ): IOperandType {
    return {
      ...BareOperand.of(typeName, { kind: "declared" }),
      dimensions,
      functionPointer: true,
    };
  }

  /**
   * #2543: a header variable whose type is a function pointer, written
   * inline (`uint32_t (*g_op)(uint32_t)`) or through a typedef (`op_fn
   * g_typed`): its declared type, whose call `callResult` types. Undefined
   * for any other variable, an array of function pointers included.
   */
  static functionPointerVariable(
    name: string,
    lookup: IForeignSymbolLookup,
  ): string | undefined {
    const symbol = ForeignTypeFacts.foreignSymbol(lookup, name);
    if (symbol?.kind !== "variable" || !symbol.type) return undefined;
    const result = ForeignTypeFacts.callResultOf(
      symbol.type,
      symbol.isArray ? (symbol.arrayDimensions ?? [""]) : [],
      lookup,
    );
    return result === undefined ? undefined : symbol.type;
  }

  /**
   * What calling a value of C type `cType` gives, through its typedefs to
   * its function pointer; null for a type that is no function pointer, and
   * for one whose result cnx does not read. One answer for a header's
   * function-pointer variable and for an element of a header's array of
   * them (#1498 review: `g_ops[0]()` was untyped, where `g_one()` was not)
   */
  static callResult(
    cType: string,
    lookup: IForeignSymbolLookup,
    target: ITargetDescription | null,
  ): IOperandType | null {
    const result = ForeignTypeFacts.callResultOf(cType, [], lookup);
    return result === undefined
      ? null
      : ForeignTypeFacts.operandType(result, lookup, target);
  }

  /**
   * The spelling of what calling a value of `cType` gives, through any
   * typedefs to its function pointer; undefined for a type that is no
   * function pointer, and for an array of them
   */
  private static callResultOf(
    cType: string,
    dimensions: ReadonlyArray<number | string>,
    lookup: IForeignSymbolLookup,
  ): string | undefined {
    if (dimensions.length > 0) return undefined;
    return CFunctionType.functionPointedTo(cType, lookup)?.result;
  }

  /**
   * #1498: the function pointer a C type reaches -- itself, or through its
   * typedefs, as many as it has (`typedef op_fn op_alias;`) -- as its
   * spelling, `int32_t (*)(int32_t)`; null for a type that reaches none. The
   * one answer to "is this C type a function pointer" for every reader.
   */
  static functionPointerSpelling(
    cType: string,
    lookup: Pick<IForeignSymbolLookup, "getCSymbol" | "getCppSymbol">,
  ): string | null {
    // The spelling as written -- a parameter's `const` is part of the
    // signature -- and the name a typedef is looked up by unqualified
    let type = cType.trim();
    for (let hop = 0; hop < ForeignTypeFacts.MAX_TYPEDEF_HOPS; hop += 1) {
      if (FunctionPointerSpelling.of(type) !== null) return type;
      const typedef = ForeignTypeFacts.foreignSymbol(
        lookup,
        ForeignTypeFacts.spellingOf(type),
      );
      if (typedef?.kind !== "type" || !typedef.type) return null;
      if (
        "arrayDimensions" in typedef &&
        (typedef.arrayDimensions ?? []).length > 0
      ) {
        return null;
      }
      // A typedef's leading `const` is recorded apart from its type:
      // `typedef const char* (*name_fn)(void)` returns a `const char*`
      type =
        "isConst" in typedef && typedef.isConst === true
          ? `const ${typedef.type}`
          : typedef.type;
    }
    return null;
  }

  /**
   * The result of calling a C function or a C++ function (by its `::` key).
   * A C++ overload set whose return categories disagree is indeterminate:
   * which one the call selects is C++'s overload resolution, not ours.
   */
  static callOperand(
    name: string,
    lookup: IForeignSymbolLookup,
    target: ITargetDescription | null,
  ): IOperandType | null {
    const cFunction = lookup.getCSymbol(name);
    const returns =
      cFunction?.kind === "function"
        ? [cFunction.type]
        : lookup
            .getCppOverloads(name)
            .filter((symbol) => symbol.kind === "function")
            .map((symbol) => ("type" in symbol ? symbol.type : undefined));
    const results = returns.map((type) =>
      type ? ForeignTypeFacts.operandType(type, lookup, target) : null,
    );
    if (results.length === 0) return null;
    const first = results[0];
    const agree = results.every(
      (result) =>
        result?.category === first?.category &&
        result?.typeName === first?.typeName,
    );
    if (!agree) {
      return {
        ...ForeignTypeFacts.UNTYPED,
        hasSideEffect: true,
        form: { kind: "foreign", indeterminate: true },
      };
    }
    return first
      ? { ...first, hasSideEffect: true, volatileAccess: false }
      : null;
  }

  private static readonly UNTYPED: IOperandType = BareOperand.of(null, {
    kind: "foreign",
    indeterminate: false,
  });

  /**
   * The element type a spelling denotes, walking typedefs spelling-first, and
   * the array dimensions the typedefs it passed through add.
   */
  private static elementOf(
    cType: string,
    lookup: IForeignSymbolLookup,
    target: ITargetDescription | null,
  ): {
    element: TForeignElement | null;
    dimensions: Array<number | string>;
    /** The typedef that makes an array of a struct with no name (#1609) */
    arrayTypedef?: IArrayTypedef;
    volatile: boolean;
    /**
     * The spelling that named an integer or float element, typedefs followed
     * to it, when cnx does not fix its width (see IOperandType.cType)
     */
    spelling: string | null;
    /** The spelling the element was named by, typedefs followed to it */
    named: string | null;
    /** Where the walk ended on a type no value has */
    noValue: "void" | "function" | null;
    /** Whether the walk ended at a pointer or a reference (#1498 review) */
    pointer: boolean;
  } | null {
    const dimensions: Array<number | string> = [];
    let volatile = false;
    let spelled = cType;
    // An anonymous enum is named by the typedef that names it
    let typedefName = ForeignTypeFacts.spellingOf(cType);
    for (let hop = 0; hop < ForeignTypeFacts.MAX_TYPEDEF_HOPS; hop += 1) {
      // Asked first, and at each hop: a typedef too can point to a struct with
      // no name, or make an array of one (#1609), and the `*` or `volatile` of
      // one of its members is not the type's
      const anonymous = ForeignTypeFacts.anonymousStruct(spelled, lookup);
      if (anonymous !== null) {
        return {
          ...anonymous,
          dimensions,
          volatile: volatile || anonymous.volatile,
          ...(anonymous.element !== null &&
            dimensions.length > 0 && {
              arrayTypedef: {
                name: ForeignTypeFacts.spellingOf(cType),
                dimensions,
              },
            }),
        };
      }
      // Read before `spellingOf` strips it: a `volatile` at any hop -- the
      // declaration's, or a typedef's -- makes each read a side effect
      volatile ||= ForeignTypeFacts.isVolatile(spelled);
      const type = ForeignTypeFacts.spellingOf(spelled);
      const step = ForeignTypeFacts.typedefHop(
        type,
        typedefName,
        lookup,
        target,
      );
      if (step === null) {
        // An array of something this cannot type is still an array
        return dimensions.length > 0
          ? {
              element: null,
              dimensions,
              volatile,
              spelling: null,
              named: null,
              noValue: null,
              pointer: false,
            }
          : null;
      }
      if (!("aliases" in step)) {
        return ForeignTypeFacts.endOfWalk(step, type, dimensions, volatile);
      }
      dimensions.push(...step.dimensions);
      typedefName = type;
      spelled = step.aliases;
    }
    return null;
  }

  /**
   * Where a typedef walk ends, at a hop it does not follow: the element
   * `type` names, a type no value has, or a pointer, whose target cnx does
   * not read
   */
  private static endOfWalk(
    step: Exclude<TTypedefHop, { readonly aliases: string }>,
    type: string,
    dimensions: Array<number | string>,
    volatile: boolean,
  ): NonNullable<ReturnType<typeof ForeignTypeFacts.elementOf>> {
    if (!("element" in step)) {
      return {
        element: null,
        dimensions,
        volatile,
        spelling: null,
        named: null,
        noValue: "noValue" in step ? step.noValue : null,
        pointer: "pointer" in step,
      };
    }
    const spelling =
      ForeignTypeFacts.hasWidth(step.element) &&
      !ForeignTypeFacts.fixesWidth(type)
        ? type
        : null;
    return {
      element: step.element,
      dimensions,
      volatile,
      spelling,
      named: type,
      noValue: null,
      pointer: false,
    };
  }

  /**
   * A struct or union a header writes with no name, `struct { uint8_t a; }`:
   * named by that text, which its members are recorded under (ADR-015), and
   * qualified only by what stands outside its braces, since a qualifier or a
   * `*` inside them is a member's. Null where the spelling writes no such
   * struct, so the walk reads it as any other.
   */
  private static anonymousStruct(
    cType: string,
    lookup: IForeignSymbolLookup,
  ): ReturnType<typeof ForeignTypeFacts.elementOf> {
    const spelled = AnonymousStructName.of(cType);
    if (spelled === null) return null;
    const outside = spelled.outside;
    const volatile = ForeignTypeFacts.isVolatile(outside);
    if (outside.includes("*") || outside.includes("&")) {
      return {
        element: null,
        dimensions: [],
        volatile,
        spelling: null,
        named: null,
        noValue: null,
        pointer: true,
      };
    }
    return {
      element: ForeignTypeFacts.structElement(spelled.name, lookup),
      dimensions: [],
      volatile,
      spelling: null,
      named: spelled.name,
      noValue: null,
      pointer: false,
    };
  }

  /**
   * What one spelling names: an element, the typedef to follow, a type no
   * value has, or null where the walk ends -- a pointer, a reference, or a
   * name that is none of these. A typedef of a function type says so, as
   * 1.2 read its declarator; its spelling, `result (params)` (#1213), is
   * never asked, since `_Atomic(int)` ends in `)` and `void (void *)` holds
   * a `*`.
   */
  private static typedefHop(
    type: string,
    typedefName: string,
    lookup: IForeignSymbolLookup,
    target: ITargetDescription | null,
  ): TTypedefHop | null {
    if (type.includes("*") || type.includes("&")) return { pointer: true };
    if (type === "void") return { noValue: "void" };
    const known = ForeignTypeFacts.knownSpelling(type, target);
    if (known !== undefined) return { element: known };
    if (type.startsWith("enum ") || ForeignTypeFacts.isEnum(lookup, type)) {
      const typeName = type.startsWith("enum {")
        ? typedefName
        : type.replace(/^enum /, "");
      return {
        element: {
          typeName,
          category: "enum",
          bitWidth: null,
          structTypeName: null,
          handleTypeName: null,
        },
      };
    }
    const tag = type.replace(/^struct /, "");
    if (
      ForeignTypeFacts.isStruct(lookup, tag) ||
      ForeignTypeFacts.isCppClass(lookup, tag)
    ) {
      return { element: ForeignTypeFacts.structElement(tag, lookup) };
    }
    const typedef = ForeignTypeFacts.foreignSymbol(lookup, type);
    if (typedef?.kind !== "type") return null;
    if ("isFunctionType" in typedef && typedef.isFunctionType === true) {
      return { noValue: "function" };
    }
    if (!typedef.type) return null;
    const dimensions =
      "arrayDimensions" in typedef ? (typedef.arrayDimensions ?? []) : [];
    return { aliases: typedef.type, dimensions };
  }

  /**
   * #1498: a struct the walk names. It is a struct value only where its
   * headers list its fields and it is no C++ class or struct, which cnx does
   * not convert as a C struct; an opaque one is a handle, held through a
   * pointer (ADR-030)
   */
  private static structElement(
    name: string,
    lookup: IForeignSymbolLookup,
  ): TForeignElement {
    const cppClass = ForeignTypeFacts.isCppClass(lookup, name);
    const fields = lookup.getStructFields(name) !== undefined;
    return {
      typeName: name,
      category: "none",
      bitWidth: null,
      structTypeName: fields && !cppClass ? name : null,
      handleTypeName: ForeignTypeFacts.isHandleType(name, lookup) ? name : null,
      ...(cppClass && { cppClass: true }),
    };
  }

  /** A class, or a struct, that a C++ header declares, listing data or not */
  private static isCppClass(
    lookup: IForeignSymbolLookup,
    type: string,
  ): boolean {
    const kind = lookup.getCppSymbol(type)?.kind;
    return kind === "class" || kind === "struct";
  }

  private static isEnum(lookup: IForeignSymbolLookup, type: string): boolean {
    return (
      lookup.getCSymbol(type)?.kind === "enum" ||
      lookup.getCppSymbol(type)?.kind === "enum"
    );
  }

  /** Qualifiers and a leading `std::` or `::` removed, blanks collapsed */
  private static spellingOf(cType: string): string {
    return ForeignTypeFacts.unqualified(cType).replace(/^(?:std)?::/, "");
  }

  /** An integer or a float: an element with a width, fixed or not */
  private static hasWidth(element: TForeignElement): boolean {
    return (
      element.category === "signed" ||
      element.category === "unsigned" ||
      element.category === "floating"
    );
  }

  /**
   * The least width C promises a C library integer whose width it leaves to
   * the library: `int_fastN_t`/`int_leastN_t` have N bits or more,
   * `intmax_t` 64 (C11 7.20.1); null for any other spelling
   */
  static leastBits(type: string): number | null {
    const least = /^u?int_(?:fast|least)(8|16|32|64)_t$/.exec(type);
    if (least) return Number(least[1]);
    return /^u?intmax_t$/.test(type) ? 64 : null;
  }

  /**
   * Whether a spelling's width is the same on every target: `uint8_t`,
   * `int_least16_t`, `char`. The rest are sized by the target's data model
   * (`size_t`, `long`, `double`) or by none (`int_fast16_t`).
   */
  private static fixesWidth(type: string): boolean {
    return FIXED_INTEGER.test(type) || type === "char";
  }

  /**
   * The system header that declares a C type the language knows by name:
   * `<stdint.h>` for `uint8_t`, `int_fast16_t` or `intptr_t`, `<stddef.h>`
   * for `size_t` and `ptrdiff_t`, `<stdbool.h>` for `bool`. Null for one of
   * C's own spellings (`int`, `unsigned char`, `double`, `_Bool`), which no
   * header declares, and undefined for a name the language does not know,
   * which only a header cnx reads can declare.
   */
  static declaringHeader(type: string): TSystemHeader | null | undefined {
    const known = ForeignTypeFacts.spelled(type, null);
    return known === undefined ? undefined : known.header;
  }

  /**
   * Whether the language knows `type` by name: one of C's own types, or one
   * a system header in `declaringHeader` declares
   */
  static isKnownSpelling(type: string): boolean {
    return ForeignTypeFacts.spelled(type, null) !== undefined;
  }

  /**
   * The C types the language knows by name, or undefined for any other
   * spelling. A known name with no width on this target (no target, or the C
   * library's choice) keeps its category and gives a null width.
   */
  private static knownSpelling(
    type: string,
    target: ITargetDescription | null,
  ): TForeignElement | undefined {
    return ForeignTypeFacts.spelled(type, target)?.element;
  }

  /** Each known spelling's element and declaring header, decided once */
  private static spelled(
    type: string,
    target: ITargetDescription | null,
  ): TKnownSpelling | undefined {
    const fixed = FIXED_INTEGER.exec(type);
    if (fixed) {
      return {
        element: ForeignTypeFacts.integer(fixed[1] === "u", Number(fixed[2])),
        header: "stdint",
      };
    }
    if (/^u?int_fast(?:8|16|32|64)_t$|^u?intmax_t$/.test(type)) {
      return {
        element: ForeignTypeFacts.integer(type.startsWith("u"), null),
        header: "stdint",
      };
    }
    const pointerSized = target?.pointer_bits ?? null;
    switch (type) {
      case "size_t":
        return {
          element: ForeignTypeFacts.integer(true, target?.size_t_bits ?? null),
          header: "stddef",
        };
      case "ptrdiff_t":
        return {
          element: ForeignTypeFacts.integer(false, pointerSized),
          header: "stddef",
        };
      case "intptr_t":
        return {
          element: ForeignTypeFacts.integer(false, pointerSized),
          header: "stdint",
        };
      case "uintptr_t":
        return {
          element: ForeignTypeFacts.integer(true, pointerSized),
          header: "stdint",
        };
      case "char":
        return {
          element: {
            typeName: "char",
            category: "character",
            bitWidth: 8,
            structTypeName: null,
            handleTypeName: null,
          },
          header: null,
        };
      case "_Bool":
        return { element: BOOLEAN, header: null };
      case "bool":
        return { element: BOOLEAN, header: "stdbool" };
      case "float":
        return {
          element: ForeignTypeFacts.floating(target?.float_bits ?? 32),
          header: null,
        };
      case "double":
        return {
          element: ForeignTypeFacts.floating(target?.double_bits ?? 64),
          header: null,
        };
      case "long double":
        return {
          element: ForeignTypeFacts.floating(target?.long_double_bits ?? null),
          header: null,
        };
    }
    const standard = ForeignTypeFacts.standardInteger(type, target);
    return standard === undefined
      ? undefined
      : { element: standard, header: null };
  }

  /** `signed char`, `unsigned`, `long long int` and the rest of C's integers */
  private static standardInteger(
    type: string,
    target: ITargetDescription | null,
  ): TForeignElement | undefined {
    const words = type.split(" ");
    const allowed = new Set([
      "signed",
      "unsigned",
      "short",
      "long",
      "int",
      "char",
    ]);
    if (!words.every((word) => allowed.has(word))) return undefined;
    const isUnsigned = words.includes("unsigned");
    if (words.includes("char")) {
      return words.length === 2
        ? ForeignTypeFacts.integer(isUnsigned, 8)
        : undefined;
    }
    const longs = words.filter((word) => word === "long").length;
    let width: number | null | undefined = target?.int_bits;
    if (words.includes("short")) width = target?.short_bits;
    if (longs === 1) width = target?.long_bits;
    if (longs === 2) width = target?.long_long_bits;
    return ForeignTypeFacts.integer(isUnsigned, width ?? null);
  }

  private static integer(
    isUnsigned: boolean,
    width: number | null,
  ): TForeignElement {
    const sized = width !== null && [8, 16, 32, 64].includes(width);
    const prefix = isUnsigned ? "u" : "i";
    return {
      typeName: sized ? `${prefix}${width}` : null,
      category: isUnsigned ? "unsigned" : "signed",
      bitWidth: width,
      structTypeName: null,
      handleTypeName: null,
    };
  }

  private static floating(width: number | null): TForeignElement {
    return {
      typeName: width === 32 || width === 64 ? `f${width}` : null,
      category: "floating",
      bitWidth: null,
      structTypeName: null,
      handleTypeName: null,
    };
  }

  /** Whether a C spelling is `volatile`-qualified */
  private static isVolatile(cType: string): boolean {
    return /\bvolatile\b/.test(cType);
  }

  private static unqualified(cType: string): string {
    return cType
      .replace(/\b(?:const|volatile)\b/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }
}

export default ForeignTypeFacts;
