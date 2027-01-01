/**
 * Unified Symbol Table
 * Stores symbols from all source languages and detects conflicts
 *
 * ADR-055 Phase 7: Fully typed symbol storage using discriminated unions.
 * - TSymbol: cnx symbols (rich type system with TType)
 * - TCSymbol: C header symbols (string types)
 * - TCppSymbol: C++ header symbols (string types)
 */

import AnonymousStructName from "../../utils/AnonymousStructName";
import CFunctionType from "../../utils/CFunctionType";
import type IUnreadBitWidth from "../../types/IUnreadBitWidth";
import DeclarationSite from "../../utils/DeclarationSite";
import OpaqueTypeResolution from "../../utils/OpaqueTypeResolution";
import { produce, enableMapSet } from "immer";
import ESourceLanguage from "../../utils/types/ESourceLanguage";
import IConflict from "../../types/IConflict";
import IStructFieldInfo from "../../types/symbols/IStructFieldInfo";
import type TStructLayout from "../../types/TStructLayout";
import IStructSymbolState from "../../types/symbols/IStructSymbolState";
import TJsonSafe from "../../utils/types/TJsonSafe";
import TSymbol from "../../types/symbols/TSymbol";
import TCSymbol from "../../types/symbols/c/TCSymbol";
import TCppSymbol from "../../types/symbols/cpp/TCppSymbol";
import type ICppClassSymbol from "../../types/symbols/cpp/ICppClassSymbol";
import ForeignRedeclaration from "../../utils/ForeignRedeclaration";
import TAnySymbol from "../../types/symbols/TAnySymbol";
import IStructSymbol from "../../types/symbols/IStructSymbol";
import TypeResolver from "../../utils/TypeResolver";
import ForeignTypeFacts from "../../utils/ForeignTypeFacts";
import FunctionPointerSpelling from "../../utils/FunctionPointerSpelling";
import type ITargetDescription from "../../types/ITargetDescription";
import invariant from "../../utils/invariant";
import Linkage from "../../utils/Linkage";
import TypedefChain from "../../utils/TypedefChain";
import CppNamespaceUtils from "../../utils/CppNamespaceUtils";
import type IResolvedSymbols from "../../types/IResolvedSymbols";
import type ITypeAsRead from "../../types/symbols/ITypeAsRead";
import type ICParameterInfo from "../../types/symbols/c/ICParameterInfo";
import type ICppParameterInfo from "../../types/symbols/cpp/ICppParameterInfo";
import type TMemberMacro from "../../types/TMemberMacro";
import type IMemberMacros from "../../types/IMemberMacros";

// Enable immer support for Map and Set (must be called once at module scope)
enableMapSet();

/** The run-wide table's macros: it reads no file, so none */
const NO_MEMBER_MACROS: IMemberMacros = {
  effects: new Map(),
  expandedIn: new Map(),
};
const RESHAPES: TMemberMacro = { effect: "reshapes" };
const HIDES: TMemberMacro = { effect: "hides" };

const STRUCT_LAYOUTS: ReadonlySet<string> = new Set<TStructLayout>([
  "union",
  "bit-packed",
  "unrecorded-member",
  "derived",
  "virtual",
]);

/** Create a fresh initial struct symbol state */
function createInitialStructState(): IStructSymbolState {
  return {
    opaqueTypes: new Set(),
    typedefToTag: new Map(),
    structTagsWithBodies: new Set(),
    pointerTypedefs: new Set(),
    structLayoutsByFile: new Map(),
    structsWithUnlistedMembersByFile: new Map(),
  };
}

/**
 * Central symbol table for cross-language interoperability
 *
 * Per user requirement: Symbol conflicts between cnx and C/C++ are ERRORS.
 * - ERROR: Same symbol defined in cnx and C/C++
 * - OK: Multiple `extern` declarations in C (declaration, not definition)
 * - OK: Function overloads in C++ (different signatures)
 */
class SymbolTable implements IResolvedSymbols {
  // ========================================================================
  // cnx Symbol Storage (TSymbol)
  // ========================================================================

  /** All cnx TSymbols indexed by bare name (ADR-055: `init`, not `Motor__init`) */
  private readonly tSymbols: Map<string, TSymbol[]> = new Map();

  /**
   * All cnx TSymbols indexed by transpiled C name — their canonical identity.
   *
   * ADR-063 makes the qualified name injective, so it identifies a symbol
   * without needing a scope to interpret it. The bare-name index above answers
   * a different question ("what does `init` mean *here*?", which needs ADR-057
   * local->scope->global context); this one answers "which symbol is
   * `Motor__init`?". Codegen holds the latter, and before this index existed it
   * had to ask the former and got a silent empty result.
   *
   * For a global symbol both indexes share a key, since its bare name already
   * is its canonical identity.
   */
  private readonly tSymbolsByCName: Map<string, TSymbol[]> = new Map();

  /** cnx TSymbols indexed by source file */
  private readonly tSymbolsByFile: Map<string, TSymbol[]> = new Map();

  // ========================================================================
  // C Symbol Storage (TCSymbol)
  // ========================================================================

  /** All C symbols indexed by name */
  private readonly cSymbols: Map<string, TCSymbol[]> = new Map();

  /** C symbols indexed by source file */
  private readonly cSymbolsByFile: Map<string, TCSymbol[]> = new Map();

  // ========================================================================
  // C++ Symbol Storage (TCppSymbol)
  // ========================================================================

  /** All C++ symbols indexed by name */
  private readonly cppSymbols: Map<string, TCppSymbol[]> = new Map();

  /** C++ symbols indexed by source file */
  private readonly cppSymbolsByFile: Map<string, TCppSymbol[]> = new Map();

  /** C++ symbols by owner (`""` at file scope), then unqualified name (#2116) */
  private readonly cppMembers: Map<string, Map<string, TCppSymbol[]>> =
    new Map();

  // ========================================================================
  // Auxiliary Data (shared across languages)
  // ========================================================================

  /** #2494 review: header path -> the macros it `#undef`s */
  private readonly undefinedMacrosByFile = new Map<string, readonly string[]>();

  /** Struct field information: struct name -> (field name -> field info) */
  private readonly structFields: Map<string, Map<string, IStructFieldInfo>> =
    new Map();

  /**
   * #2474: each struct's fields by the file that declared them, struct name ->
   * (declaring file -> fields), so a view answers with the struct its file
   * reads rather than the last header's
   */
  private readonly structFieldsByFile: Map<
    string,
    Map<string, Map<string, IStructFieldInfo>>
  > = new Map();

  /**
   * Issue #985 recovery: names of external function-like MACROS recovered by
   * translation-unit preprocessing (ExternalDeclarationOracle) for headers cnx
   * could not preprocess standalone. Macros have no declaration to parse, so
   * only their names are known; consulted by the undeclared-`global.`-call check
   * so it does not false-positive on a real macro (e.g. FreeRTOS pdMS_TO_TICKS).
   * Recovered FUNCTIONS are registered as full symbols (with signatures) instead.
   */
  private readonly externalDeclarationNames: Set<string> = new Set();

  /**
   * Issue #958: Immutable struct symbol state — additive only, query-time resolution.
   * Replaces the separate opaqueTypes field.
   */
  private structState: IStructSymbolState = createInitialStructState();

  /**
   * Devin, #2746: each header's own struct facts, as `declaring` recorded
   * them while it was declared, which its cache record holds. `structState`
   * merges every header's; a record that held all of it replayed other
   * headers' facts into a warm build, the stale ones of a header edited
   * since included.
   */
  private readonly structStateByHeader = new Map<string, IStructSymbolState>();

  /** The header `declaring` is declaring, or null outside one */
  private declaringHeader: string | null = null;

  /**
   * Issue #208: Track enum backing type bit widths
   * C++14 typed enums: enum Name : uint8_t { ... } have explicit bit widths
   */
  private readonly enumBitWidth: Map<string, number> = new Map();

  /**
   * #2474: the headers the reading file's own C includes bring in. A name two
   * headers declare is the declaration one of these makes, not the build's
   * first; null on the run-wide table, which prefers none.
   */
  private visibleHeaders: ReadonlySet<string> | null = null;
  /**
   * Devin, #2746: the macros the reading file's compile ends with, as they
   * bear on a struct's members; none for the run-wide table, which reads no
   * file
   */
  private memberMacros: IMemberMacros = NO_MEMBER_MACROS;

  /** #2514: the headers two `.cnx` files' compiles read differently */
  private disputedHeaders: ReadonlySet<string> = new Set();
  /** #2510 review: `SymbolTable.getStructScopedNames` */
  private readonly structScopedNames = new Map<string, string[]>();
  /** #2510 review: the classes with a base cnx cannot see, by `dimensionKey` */
  private readonly opaqueStructs = new Set<string>();
  /** #2510 review: why a header array's macro dimension stayed unread, by `dimensionKey` */
  private readonly unreadDimensions = new Map<string, IUnreadBitWidth>();

  // ========================================================================
  // cnx Symbol Methods (TSymbol)
  // ========================================================================

  /**
   * Append a symbol to one of the multi-value indexes, creating the bucket on
   * first use.
   *
   * Every index in this class is `Map<string, T[]>` and was maintained by its
   * own copy of this get/push-or-set block. Adding an index meant writing the
   * block again and remembering `clear()` — the "edit it in two places"
   * anti-pattern CLAUDE.md calls the worst in the project.
   */
  private static appendToIndex<T>(
    index: Map<string, T[]>,
    key: string,
    symbol: T,
  ): void {
    const existing = index.get(key);
    if (existing) {
      existing.push(symbol);
    } else {
      index.set(key, [symbol]);
    }
  }

  /**
   * Add a cnx TSymbol to the table
   */
  addTSymbol(symbol: TSymbol): void {
    // #1285: read the identity the symbol was built with rather than deriving
    // it again. The symbol and its index key can no longer disagree, because
    // there is no second derivation to disagree with -- previously this called
    // the encoder a second time and stayed correct only because it happened to
    // be the same encoder.
    const cName = symbol.fullyQualifiedCName;

    SymbolTable.appendToIndex(this.tSymbols, symbol.name, symbol);
    SymbolTable.appendToIndex(this.tSymbolsByCName, cName, symbol);
    SymbolTable.appendToIndex(this.tSymbolsByFile, symbol.sourceFile, symbol);

    // Auto-register struct fields for the operand typer's field lookups
    if (symbol.kind === "struct") {
      this.registerStructFields(symbol, cName);
    }
  }

  /**
   * Register struct fields in structFields map for cross-file type resolution.
   * Called automatically when adding struct symbols.
   * Issue #981: Now preserves string dimensions (macro names) for proper array detection.
   *
   * @param cName The struct's transpiled C name, already computed by the caller —
   *   passed in rather than re-derived so this symbol's identity has one producer
   *   per call, matching the canonical-identity rule the index above relies on.
   */
  private registerStructFields(struct: IStructSymbol, cName: string): void {
    for (const [fieldName, fieldInfo] of struct.fields) {
      // Convert TType to string for structFields map
      const typeString = TypeResolver.getTypeName(fieldInfo.type);

      this.addStructField(
        cName,
        fieldName,
        typeString,
        fieldInfo.dimensions && fieldInfo.dimensions.length > 0
          ? fieldInfo.dimensions
          : undefined,
        undefined,
        struct.sourceFile,
      );
    }
  }

  /**
   * Add multiple cnx TSymbols at once
   */
  addTSymbols(symbols: readonly TSymbol[]): void {
    for (const symbol of symbols) {
      this.addTSymbol(symbol);
    }
  }

  /**
   * Get a TSymbol by name (returns first match, or undefined)
   */
  getTSymbol(name: string): TSymbol | undefined {
    const symbols = this.tSymbols.get(name);
    return symbols?.[0];
  }

  /**
   * Get all TSymbols with a given name (for overload detection)
   */
  getTOverloads(name: string): TSymbol[] {
    return this.tSymbols.get(name) ?? [];
  }

  /**
   * Get TSymbols by source file
   */
  getTSymbolsByFile(file: string): TSymbol[] {
    return this.tSymbolsByFile.get(file) ?? [];
  }

  /**
   * Get all TSymbols
   */
  getAllTSymbols(): TSymbol[] {
    const result: TSymbol[] = [];
    for (const symbols of this.tSymbols.values()) {
      result.push(...symbols);
    }
    return result;
  }

  /**
   * Get TSymbol count
   */
  getTSize(): number {
    let count = 0;
    for (const symbols of this.tSymbols.values()) {
      count += symbols.length;
    }
    return count;
  }

  // ========================================================================
  // C Symbol Methods (TCSymbol)
  // ========================================================================

  /**
   * Add a C symbol to the table
   * Issue #981: Also register struct fields for type resolution
   */
  /**
   * #2510 review: a C++ compile reads an enum constant declared inside a
   * struct as `Packet::N`, not `N`. The C++ resolver's are always the class's;
   * a C header's (`ICEnumMemberSymbol.inStruct`), which C gives file scope,
   * are the struct's only in a C++ run. Each is dropped from the file-scope
   * indexes and kept for its own struct's bounds and widths
   * (`getStructScopedNames`).
   */
  scopeStructEnumerators(cppMode: boolean): void {
    const scoped = (symbol: TCSymbol | TCppSymbol): boolean =>
      symbol.kind === "enum_member" &&
      symbol.inStruct !== undefined &&
      (cppMode || symbol.sourceLanguage === ESourceLanguage.Cpp);
    const indexes: Map<string, Array<TCSymbol | TCppSymbol>>[] = [
      this.cSymbols,
      this.cSymbolsByFile,
      this.cppSymbols,
      this.cppSymbolsByFile,
      ...this.cppMembers.values(),
    ];
    const all = [...this.cSymbols.values(), ...this.cppSymbols.values()];
    for (const symbol of all.flat()) {
      if (symbol.kind !== "enum_member" || symbol.inStruct === undefined) {
        continue;
      }
      if (!scoped(symbol)) continue;
      const name =
        "unqualifiedName" in symbol ? symbol.unqualifiedName : symbol.name;
      SymbolTable.appendToIndex(
        this.structScopedNames,
        SymbolTable.dimensionKey(symbol.sourceFile, symbol.inStruct),
        name,
      );
    }
    for (const index of indexes) {
      for (const [key, list] of index) {
        const kept = list.filter((symbol) => !scoped(symbol));
        if (kept.length === list.length) continue;
        if (kept.length === 0) index.delete(key);
        else index.set(key, kept);
      }
    }
    this.inheritScopedNames();
  }

  /**
   * #2510 review: a C++ class's fields also read its bases' constants, so
   * `uint8_t data[N]` in `struct Packet : Limits` reads `Limits::N`. A base
   * cnx has no class for -- a template's, a nested class's, an alias -- may
   * declare any name, so its class is opaque.
   */
  private inheritScopedNames(): void {
    const keyOf = (cls: ICppClassSymbol): string =>
      SymbolTable.dimensionKey(cls.sourceFile, cls.name);
    const inherited = new Map<ICppClassSymbol, string[] | null>();
    const namesOf = (
      cls: ICppClassSymbol,
      seen: ReadonlySet<ICppClassSymbol>,
    ): string[] | null => {
      const known = inherited.get(cls);
      if (known !== undefined) return known;
      if (seen.has(cls)) return null;
      const inner = new Set([...seen, cls]);
      // a set, as a name reached along every path of a diamond is one name
      const names = new Set(this.structScopedNames.get(keyOf(cls)) ?? []);
      for (const base of cls.bases ?? []) {
        const found = this.baseClasses(base, cls.parent);
        if (found.length === 0) return null;
        for (const each of found) {
          const more = namesOf(each, inner);
          if (more === null) return null;
          for (const name of more) names.add(name);
        }
      }
      const unique = [...names];
      inherited.set(cls, unique);
      return unique;
    };
    const derived = [...this.cppSymbols.values()]
      .flat()
      .filter(
        (symbol): symbol is ICppClassSymbol =>
          symbol.kind === "class" && (symbol.bases?.length ?? 0) > 0,
      );
    const results = derived.map((cls) => namesOf(cls, new Set()));
    derived.forEach((cls, i) => {
      const names = results[i];
      if (names === null) this.opaqueStructs.add(keyOf(cls));
      else this.structScopedNames.set(keyOf(cls), names);
    });
  }

  /**
   * #2510 review: the classes base `base`, written in namespace `parent`, may
   * name. C++ takes the innermost scope declaring it, but a scope's class may
   * be another unit's header's, which this one never reads -- so every
   * enclosing scope's class is counted, and none of the real base's missed.
   */
  private baseClasses(
    base: string,
    parent: string | undefined,
  ): ICppClassSymbol[] {
    const global = base.startsWith("::");
    const name = global ? base.slice(2) : base;
    const found: ICppClassSymbol[] = [];
    const add = (qualified: string): void => {
      for (const symbol of this.cppSymbols.get(qualified) ?? []) {
        if (symbol.kind === "class") found.push(symbol);
      }
    };
    let scope = global ? undefined : parent;
    while (scope) {
      add(CppNamespaceUtils.qualify(scope, name));
      const outer = scope.lastIndexOf("::");
      scope = outer < 0 ? undefined : scope.slice(0, outer);
    }
    add(name);
    return found;
  }

  /**
   * #2510 review: the enum constants a C++ run reads inside `header`'s struct
   * `structName` only, which its own fields' bounds and widths still read,
   * its bases' among them; null when a base cnx cannot see may declare any
   */
  getStructScopedNames(
    structName: string,
    header: string,
  ): readonly string[] | null {
    const key = SymbolTable.dimensionKey(header, structName);
    if (this.opaqueStructs.has(key)) return null;
    return this.structScopedNames.get(key) ?? [];
  }

  addCSymbol(symbol: TCSymbol): void {
    SymbolTable.appendToIndex(this.cSymbols, symbol.name, symbol);
    SymbolTable.appendToIndex(this.cSymbolsByFile, symbol.sourceFile, symbol);

    // Issue #981: Register struct fields for the operand typer's field lookups
    if (symbol.kind === "struct" && symbol.fields) {
      this.registerCStructFields(symbol.name, symbol.fields, symbol.sourceFile);
    }
  }

  /**
   * Register C struct fields in structFields map for cross-file type resolution.
   * Issue #981: Required for macro-sized array field detection on local struct variables.
   * A struct a header nests with no name is registered here too, under the
   * text its member's type names it by, which no symbol carries (ADR-015).
   */
  registerCStructFields(
    structName: string,
    fields: ReadonlyMap<
      string,
      import("../../types/symbols/c/ICFieldInfo").default
    >,
    sourceFile: string,
  ): void {
    for (const [fieldName, fieldInfo] of fields) {
      this.addStructField(
        structName,
        fieldName,
        fieldInfo.type,
        fieldInfo.arrayDimensions,
        fieldInfo.bitWidth,
        sourceFile,
      );
    }
  }

  /**
   * Add multiple C symbols at once
   */
  addCSymbols(symbols: TCSymbol[]): void {
    for (const symbol of symbols) {
      this.addCSymbol(symbol);
    }
  }

  /**
   * Register external declaration names recovered via TU preprocessing.
   * @see externalDeclarationNames
   */
  addExternalDeclarationNames(names: ReadonlySet<string>): void {
    for (const name of names) {
      this.externalDeclarationNames.add(name);
    }
  }

  /** Whether a name was recovered as an external function / function-like macro. */
  hasExternalDeclaration(name: string): boolean {
    return this.externalDeclarationNames.has(name);
  }

  /**
   * Get a C symbol by name (returns first match, or undefined)
   */
  getCSymbol(name: string): TCSymbol | undefined {
    return this.chosen(this.cSymbols.get(name) ?? []);
  }

  /**
   * This table as `sourceFile` reads it (#2474): a C or C++ name more than
   * one header declares resolves to the declaration a header in `headers`
   * makes. The view shares this table's indexes and never writes them.
   */
  seenFrom(
    headers: ReadonlySet<string>,
    memberMacros: IMemberMacros = NO_MEMBER_MACROS,
  ): IResolvedSymbols {
    return this.viewFrom(headers, memberMacros);
  }

  /** `seenFrom`'s view, as the table it is */
  private viewFrom(
    headers: ReadonlySet<string>,
    memberMacros: IMemberMacros = NO_MEMBER_MACROS,
  ): SymbolTable {
    // A live view: it reads this table's fields through the prototype chain
    const view: SymbolTable = Object.create(this);
    view.visibleHeaders = headers;
    view.memberMacros = memberMacros;
    return view;
  }

  /** #2514: record the headers two `.cnx` files' compiles read differently */
  markDisputedHeaders(paths: ReadonlySet<string>): void {
    this.disputedHeaders = paths;
  }

  /** #2514: the headers two `.cnx` files' compiles read differently */
  /** #2510 review: why each header array dimension `settleArrayDimensions` could not read stayed text */
  getUnreadDimensions(): ReadonlyMap<string, IUnreadBitWidth> {
    return this.unreadDimensions;
  }

  /** The key `getUnreadDimensions` holds a dimension's text by, in its header */
  static dimensionKey(header: string, text: string): string {
    return `${header}\n${text}`;
  }

  getDisputedHeaders(): ReadonlySet<string> {
    return this.disputedHeaders;
  }

  /** #2514: whether a declaration of `name` this table's reader reads is in a disputed header */
  inDisputedHeader(name: string): boolean {
    return this.readerPool(name).some((symbol) =>
      this.disputedHeaders.has(symbol.sourceFile),
    );
  }

  /**
   * The declaration of a name this table's reader reads (#2474): the first
   * its own headers make (`ForeignRedeclaration.pool`), its array type the
   * one C composes from all of them (C11 6.2.7), since cnx reads each header
   * as the translation unit does (#2504). Not where an including file reads
   * one of them differently (#2514): which bound it reads, cnx cannot tell.
   */
  private chosen<T extends TCSymbol | TCppSymbol>(
    symbols: readonly T[],
  ): T | undefined {
    const pool = this.poolOf(symbols);
    const first = pool[0];
    if (
      first?.kind !== "variable" ||
      first.arrayDimensions?.includes("") !== true ||
      pool.some((symbol) => this.disputedHeaders.has(symbol.sourceFile))
    ) {
      return first;
    }
    return {
      ...first,
      arrayDimensions: SymbolTable.composed(first.arrayDimensions, pool),
    };
  }

  /** `dimensions` as C composes them with each of `pool`'s array declarations */
  private static composed(
    dimensions: readonly (number | string)[],
    pool: readonly (TCSymbol | TCppSymbol)[],
  ): (number | string)[] {
    return ForeignRedeclaration.dimensions(
      dimensions,
      pool.flatMap((symbol) =>
        symbol.kind === "variable" && symbol.arrayDimensions
          ? [symbol.arrayDimensions]
          : [],
      ),
    );
  }

  /** A name's declarations its reader's headers make, else every one */
  private poolOf<T extends TCSymbol | TCppSymbol>(symbols: readonly T[]): T[] {
    const headers = this.visibleHeaders;
    return ForeignRedeclaration.pool(
      symbols,
      (symbol) => headers?.has(symbol.sourceFile) ?? true,
    );
  }

  /**
   * #2474: the dimensions an index into header array `name` is checked
   * against: an unsized `[]` takes the bound a redeclaration gives it, as C
   * composes them, even in a header its including files read differently
   * (#2514), since a bound can only reject an index there.
   */
  indexBoundsOf(name: string): (number | string)[] | undefined {
    const pool = this.readerPool(name);
    const first = pool[0];
    if (first?.kind !== "variable" || !first.arrayDimensions) return undefined;
    return SymbolTable.composed(first.arrayDimensions, pool);
  }

  /** The declarations of `name` this table's reader reads: its C ones, else its C++ ones */
  private readerPool(name: string): (TCSymbol | TCppSymbol)[] {
    const c = this.cSymbols.get(name) ?? [];
    return c.length > 0
      ? this.poolOf(c)
      : this.poolOf(this.cppSymbols.get(name) ?? []);
  }

  /** `symbols` with the reading file's headers' declarations first (#2474) */
  private visibleFirst<T extends { readonly sourceFile: string }>(
    symbols: readonly T[],
  ): T[] {
    const headers = this.visibleHeaders;
    if (headers === null) return [...symbols];
    return [
      ...symbols.filter((symbol) => headers.has(symbol.sourceFile)),
      ...symbols.filter((symbol) => !headers.has(symbol.sourceFile)),
    ];
  }

  /**
   * Whether `typeName` is a C typedef of a function pointer, through as many
   * typedefs as it takes (`typedef op_fn op_alias;`, #1498).
   *
   * 2.1 asks it, to treat a variable of such a type as callable (ADR-040).
   * cnx calls a value of a C type only by a typedef that spells the pointer,
   * `R (*)(...)`, so a C function type and a typedef of a pointer to one are
   * none (E0422 says so). Which C types take a function as a callback is the
   * wider question, and 1.4 asks `CPointerParameter.functionPointedTo` (#1601).
   * Read from `ForeignTypeFacts.functionPointerSpelling`, the one answer for a
   * C type.
   */
  isCFunctionPointerTypedef(typeName: string): boolean {
    return (
      this.getCSymbol(typeName)?.kind === "type" &&
      ForeignTypeFacts.functionPointerSpelling(typeName, this) !== null
    );
  }

  /**
   * #1610: whether a C typedef names a pointer type -- `T *` or a function
   * pointer `R (*)(...)` -- read from the typedef's declared type, as
   * `isCFunctionPointerTypedef` reads `(*)`. Unlike `isPointerTypedef`
   * (#957's include predicate, struct pointers only), this is every pointer,
   * including a typedef of one (`typedef vhandle_t vh2_t;`): the chain is
   * followed, qualifiers stripped, until a declared type spells the pointer.
   */
  isCPointerTypedef(typeName: string): boolean {
    return this.pointerTypedefOf(typeName) !== null;
  }

  /**
   * #2541: the pointer a typedef names, followed through typedefs of it
   * (`pointerTypedef`); null for a name that is no typedef of a pointer
   */
  pointerTypedefOf(typeName: string): ITypeAsRead | null {
    const pointer = this.pointerTypedef(typeName);
    return pointer === null
      ? null
      : { type: pointer.type, isConst: pointer.isConst };
  }

  /**
   * #2559 review: whether a C declared type is a pointer -- it spells `*` or
   * `(*)` itself, or names a pointer typedef (`isCPointerTypedef`). The one
   * pointer decision for a variable's type and a typedef's.
   */
  isCPointerType(typeText: string): boolean {
    const type = typeText.trimEnd();
    return (
      SymbolTable.spellsPointer(type) ||
      this.isCPointerTypedef(TypedefChain.unqualified(type))
    );
  }

  /**
   * #2541: the pointer a typedef names, followed through typedefs of it, with
   * no typedef left in it: `bytes_t` is `uint8_t*`, and a function pointer
   * typedef its `R (*)(...)`. A typedef's `const` is what the pointer points
   * to when the typedef spells the `*` (`typedef const uint8_t*
   * const_bytes_t`), and the pointer's own when it names another typedef
   * (`typedef const bytes_t fixed_t`), as a declarator's last `* const` is
   * (`isConstPointer`): a parameter of it does not see that one, and a
   * pointer to it does. A C++ header's typedef or alias is one as a C
   * header's is. Null for a name that is no typedef of a pointer.
   */
  private pointerTypedef(
    name: string,
  ): (ITypeAsRead & { readonly isConstPointer: boolean }) | null {
    for (const typedef of TypedefChain.of(name, this)) {
      // `typedef char *names_t[4]` is an array of pointers, not a pointer
      if (typedef.arrayDimensions.length > 0) return null;
      const type = typedef.type.trimEnd();
      if (SymbolTable.spellsPointer(type)) {
        return {
          type,
          isConst: typedef.isConst,
          isConstPointer: this.isConstObject(name),
        };
      }
    }
    return null;
  }

  /**
   * Whether an object of the type a typedef names is itself const, an array's
   * elements for one: `typedef const uint8_t byte_t`, `typedef const bytes_t
   * fixed_t`, `typedef char *const name_t`. The `const` of `typedef const char
   * *row_t[2]` is what each element points to.
   */
  private isConstObject(name: string): boolean {
    return TypedefChain.of(name, this).some((typedef) =>
      SymbolTable.spellsPointer(typedef.type.trimEnd())
        ? typedef.isConstPointer
        : typedef.isConst,
    );
  }

  /** Whether a type spells a pointer itself: `T *` or `R (*)(...)` */
  private static spellsPointer(type: string): boolean {
    return type.endsWith("*") || FunctionPointerSpelling.of(type) !== null;
  }

  /**
   * #1609: a parameter typed by an array typedef, as the array it declares:
   * `mac_t b` (`typedef uint8_t mac_t[6]`) is `uint8_t b[6]`, and `mac_t m[2]`
   * is `uint8_t m[2][6]`. A `const` on the typedef's name is its elements'
   * (C11 6.7.3p9), and so is one that the element's own typedef has
   * (`typedef const uint8_t byte_t`), of an array the declarator spells too.
   * Null for any other type, and where the declarator makes the parameter a
   * pointer or a reference to that array.
   */
  private spelledArrayOf(
    parameter: ICParameterInfo | ICppParameterInfo,
  ): Partial<ICParameterInfo> | null {
    if (
      parameter.isNestedDeclarator === true ||
      ("isReference" in parameter && parameter.isReference === true)
    ) {
      return null;
    }
    let isConst = parameter.isConst;
    let array: Partial<ICParameterInfo> | null = null;
    const dimensions: Array<number | string> = [];
    for (const typedef of TypedefChain.of(parameter.type, this)) {
      if (typedef.arrayDimensions.length > 0) {
        dimensions.push(...typedef.arrayDimensions);
        // `const char *names_t[2]`: the leading `const` is what each element
        // points to, and one on the typedef's name is the elements' own
        const isPointer = SymbolTable.spellsPointer(typedef.type.trimEnd());
        const constPointer = isPointer && (isConst || typedef.isConstPointer);
        array = {
          type: typedef.type,
          isConst:
            typedef.isConst ||
            (!isPointer && (isConst || this.isConstObject(typedef.type))),
          ...(constPointer && { constPointerElement: true }),
          // Nothing but the parameter's own typedef names such an array
          ...(AnonymousStructName.is(typedef.type) && {
            arrayTypedef: {
              name: TypedefChain.unqualified(parameter.type),
              dimensions,
            },
          }),
        };
      }
      isConst ||= typedef.isConst;
    }
    if (array === null) {
      return parameter.isArray &&
        !parameter.isConst &&
        this.isConstObject(parameter.type)
        ? { isConst: true }
        : null;
    }
    return {
      ...array,
      isArray: true,
      arrayDimensions: [...(parameter.arrayDimensions ?? []), ...dimensions],
    };
  }

  /**
   * #2541: the data pointer a parameter's type names through a typedef, as
   * this table reads the typedef: `bytes_t` is `uint8_t*`, `bytes_t*` is
   * `uint8_t**`, and in `const bytes_t* p` the pointer `p` points to is
   * const. `letter_t *` (`typedef const char letter_t`) is `const char *`
   * (#1609). Null where the declarator says what the parameter is (an array,
   * a reference, a pointer to a function), where the type spells its own
   * pointers or names none, and for a callback typedef (ADR-029).
   */
  private spelledPointerOf(
    parameter: ICParameterInfo | ICppParameterInfo,
  ): ITypeAsRead | null {
    if (
      parameter.isArray ||
      parameter.isNestedDeclarator === true ||
      ("isReference" in parameter && parameter.isReference === true)
    ) {
      return null;
    }
    // `bytes_t* const*`: the typedef's name, then the pointers it is under
    const type = parameter.type.trimEnd();
    const star = type.indexOf("*");
    const pointers = star < 0 ? "" : type.slice(star);
    const named = star < 0 ? type : type.slice(0, star);
    const pointer = this.pointerTypedef(named);
    if (pointer === null) {
      return star >= 0 && this.isConstObject(named)
        ? { type, isConst: true }
        : null;
    }
    if (AnonymousStructName.outsideOf(pointer.type).includes("(")) return null;
    if (pointers === "")
      return { type: pointer.type, isConst: pointer.isConst };
    // `const bytes_t* p` and `fixed_name_t* p`: what `p` points to is a
    // const pointer
    const pointerConst =
      parameter.isConst || pointer.isConstPointer ? " const" : "";
    return {
      type: `${pointer.type}${pointerConst}${pointers}`,
      isConst: pointer.isConst,
    };
  }

  /**
   * Get all C symbols with a given name
   */
  getCOverloads(name: string): TCSymbol[] {
    return this.visibleFirst(this.cSymbols.get(name) ?? []);
  }

  /**
   * Get C symbols by source file
   */
  getCSymbolsByFile(file: string): TCSymbol[] {
    return this.cSymbolsByFile.get(file) ?? [];
  }

  /**
   * Get all C symbols
   */
  getAllCSymbols(): TCSymbol[] {
    const result: TCSymbol[] = [];
    for (const symbols of this.cSymbols.values()) {
      result.push(...symbols);
    }
    return result;
  }

  // ========================================================================
  // C++ Symbol Methods (TCppSymbol)
  // ========================================================================

  /**
   * Add a C++ symbol to the table
   */
  addCppSymbol(symbol: TCppSymbol): void {
    SymbolTable.appendToIndex(this.cppSymbols, symbol.name, symbol);
    SymbolTable.appendToIndex(this.cppSymbolsByFile, symbol.sourceFile, symbol);
    const owner = symbol.parent ?? "";
    let members = this.cppMembers.get(owner);
    if (members === undefined) {
      members = new Map();
      this.cppMembers.set(owner, members);
    }
    SymbolTable.appendToIndex(members, symbol.unqualifiedName, symbol);
  }

  /**
   * Add multiple C++ symbols at once
   */
  addCppSymbols(symbols: TCppSymbol[]): void {
    for (const symbol of symbols) {
      this.addCppSymbol(symbol);
    }
  }

  /**
   * Get a C++ symbol by name (returns first match, or undefined)
   */
  getCppSymbol(name: string): TCppSymbol | undefined {
    return this.chosen(this.cppSymbols.get(name) ?? []);
  }

  /**
   * Get all C++ symbols with a given name
   */
  getCppOverloads(name: string): TCppSymbol[] {
    return this.visibleFirst(this.cppSymbols.get(name) ?? []);
  }

  /**
   * The C++ symbols `owner` declares as `member` -- `owner` the stored name of
   * a namespace or class, undefined at file scope. Asked by identity, so no
   * caller spells `owner::member` to find them (#2116).
   */
  getCppMembers(owner: string | undefined, member: string): TCppSymbol[] {
    return this.cppMembers.get(owner ?? "")?.get(member) ?? [];
  }

  /**
   * Get C++ symbols by source file
   */
  getCppSymbolsByFile(file: string): TCppSymbol[] {
    return this.cppSymbolsByFile.get(file) ?? [];
  }

  /**
   * Get all C++ symbols
   */
  getAllCppSymbols(): TCppSymbol[] {
    const result: TCppSymbol[] = [];
    for (const symbols of this.cppSymbols.values()) {
      result.push(...symbols);
    }
    return result;
  }

  // ========================================================================
  // Cross-Language Methods
  // ========================================================================

  /**
   * Get all symbols across all languages
   */
  getAllSymbols(): TAnySymbol[] {
    return [
      ...this.getAllTSymbols(),
      ...this.getAllCSymbols(),
      ...this.getAllCppSymbols(),
    ];
  }

  /**
   * Get first symbol matching a name across all languages.
   * Searches TSymbol, then C, then C++ collections.
   * Used by ISymbolLookup interface for constructor detection.
   */
  /**
   * Supplied to `ISymbolLookup` by STRUCTURAL conformance -- `SymbolTable` is
   * passed where that interface is expected, so this is used without ever
   * being named. `tsc` enforces it; knip cannot see it.
   *
   * @public
   */
  getSymbol(name: string): TAnySymbol | undefined {
    return (
      this.getTSymbol(name) ?? this.getCSymbol(name) ?? this.getCppSymbol(name)
    );
  }

  /**
   * Get all overloads for a name across all languages.
   *
   * cnx symbols are matched on their **bare** name, so a scoped member is
   * found by the name it carries inside its scope (`readValue`), not by its
   * transpiled C name. Callers holding a transpiled C name want
   * getOverloadsByCName instead.
   */
  getOverloads(name: string): TAnySymbol[] {
    return [
      ...this.getTOverloads(name),
      ...this.getCOverloads(name),
      ...this.getCppOverloads(name),
    ];
  }

  /**
   * Get all cnx overloads whose canonical identity is the given transpiled
   * C name (e.g. "Motor__init").
   *
   * The inverse of ScopeUtils.getTranspiledCName: that builds the name, this
   * resolves it back to the symbol. Exact match — no decomposition, so nothing
   * has to re-derive how a qualified name is spelled.
   */
  getTOverloadsByCName(cName: string): TSymbol[] {
    return this.tSymbolsByCName.get(cName) ?? [];
  }

  /**
   * Get all overloads across all languages for a transpiled C name.
   *
   * Use this wherever the caller already holds a generated C identifier —
   * codegen and anything downstream of it. C and C++ symbols have no scopes,
   * so their name is already their identity and they are matched directly;
   * cnx symbols are matched through the canonical-identity index.
   */
  getOverloadsByCName(cName: string): TAnySymbol[] {
    return [
      ...this.getTOverloadsByCName(cName),
      ...this.getCOverloads(cName),
      ...this.getCppOverloads(cName),
    ];
  }

  /**
   * The declarations of a transpiled C name this table's reader reads: a cnx
   * symbol's every one, and of a C or C++ name the ones its own headers make,
   * else every one (`ForeignRedeclaration.pool`, #2474).
   *
   * #2768: what a call reaches is asked here. `getOverloadsByCName` answers
   * with every header of the run, so a header only another `.cnx` file
   * includes made a call an overload set, and its argument was evaluated on
   * its own rather than as the one parameter the file sees.
   */
  getOverloadsReadByCName(cName: string): TAnySymbol[] {
    return [
      ...this.getTOverloadsByCName(cName),
      ...this.poolOf<TCSymbol | TCppSymbol>([
        ...(this.cSymbols.get(cName) ?? []),
        ...(this.cppSymbols.get(cName) ?? []),
      ]),
    ];
  }

  /**
   * Get symbols by source file across all languages
   */
  getSymbolsByFile(file: string): TAnySymbol[] {
    return [
      ...this.getTSymbolsByFile(file),
      ...this.getCSymbolsByFile(file),
      ...this.getCppSymbolsByFile(file),
    ];
  }

  /**
   * Get total symbol count
   */
  get size(): number {
    return this.getTSize() + this.getCSize() + this.getCppSize();
  }

  /**
   * Get C symbol count
   */
  getCSize(): number {
    let count = 0;
    for (const symbols of this.cSymbols.values()) {
      count += symbols.length;
    }
    return count;
  }

  /**
   * Get C++ symbol count
   */
  getCppSize(): number {
    let count = 0;
    for (const symbols of this.cppSymbols.values()) {
      count += symbols.length;
    }
    return count;
  }

  // ========================================================================
  // MISRA C:2012 Rule 5.1 - External Identifier Length
  // ========================================================================

  /**
   * Reject two external identifiers that are indistinguishable within the
   * target's significant-character limit (MISRA C:2012 Rule 5.1, issue #1307).
   *
   * C99 5.2.4.1 guarantees only 31 significant initial characters in an
   * external identifier, and `Scope__member` spends that budget on the
   * *encoding* rather than on the author's names -- the `__` separator costs two
   * characters per level and the scope name costs its full length. Two members
   * of `TemperatureSensorController` agree for 29 characters before their own
   * names begin, so a conforming implementation may treat them as one
   * identifier. On a hosted GCC nothing happens; on the minimal embedded
   * toolchain that is cnx's target audience the two variables silently
   * become one, and `cppcheck --addon=misra` does not report it.
   *
   * Scoped to identifiers cnx itself generates, and among those to the ones
   * with external linkage:
   * - A C or C++ header's identifiers are not this transpiler's to rename, and
   *   C++ names are mangled rather than truncated.
   * - `static` members (ADR-016 emits `private` as `static`) have internal
   *   linkage, which C99 gives a 63-character budget under a different rule.
   * - Types (struct/enum/bitmap/register) have no linkage at all.
   * - Two identifiers that are equal outright are `detectConflict`'s job
   *   (ADR-063, #1117), not this one.
   *
   * @param target The target, whose identifier significance limits apply
   * @returns One conflict per group of identifiers sharing a truncated prefix
   */
  detectMISRA51Conflicts(target: ITargetDescription): IConflict[] {
    const limit = target.external_identifier_chars;

    const byPrefix = SymbolTable.groupExternalCnxSymbolsByPrefix(
      this.getAllSymbols(),
      limit,
    );

    const conflicts: IConflict[] = [];
    for (const group of byPrefix.values()) {
      if (group.length < 2) {
        continue;
      }
      conflicts.push(SymbolTable.buildMISRA51Conflict(group, limit));
    }
    return conflicts;
  }

  /**
   * Bucket every externally-linked cnx identifier by its truncated prefix.
   *
   * Deduplicated by `fullyQualifiedCName`: one declaration can be registered
   * more than once when a file is reached along two include paths, and identity
   * -- not arrival count -- is what a linker sees.
   */
  private static groupExternalCnxSymbolsByPrefix(
    symbols: TAnySymbol[],
    limit: number,
  ): Map<string, TSymbol[]> {
    const byPrefix = new Map<string, TSymbol[]>();
    const seen = new Set<string>();

    for (const symbol of symbols) {
      if (!Linkage.isExternal(symbol)) {
        continue;
      }

      const cnxSymbol = symbol as TSymbol;
      const identifier = cnxSymbol.fullyQualifiedCName;
      if (seen.has(identifier)) {
        continue;
      }
      seen.add(identifier);

      const prefix = identifier.slice(0, limit);
      const group = byPrefix.get(prefix);
      if (group) {
        group.push(cnxSymbol);
      } else {
        byPrefix.set(prefix, [cnxSymbol]);
      }
    }

    return byPrefix;
  }

  /**
   * Build the Rule 5.1 diagnostic for one group of colliding identifiers.
   *
   * Names the cnx names the author wrote (`cnxScopedName`) rather than the
   * generated identifiers, per #1292 -- reporting `Scope__member` names
   * something that appears in no source file.
   */
  private static buildMISRA51Conflict(
    group: TSymbol[],
    limit: number,
  ): IConflict {
    const shared = group[0].fullyQualifiedCName.slice(0, limit);
    // Rendered through DeclarationSite like every other conflict location. This
    // producer landed concurrently with #1342 and carried its own `basename`
    // copy, which is ambiguous for the `can/config.cnx` + `uart/config.cnx`
    // layout #1133 supports -- both render as `config.cnx`.
    const locations = group
      .map(
        (symbol) =>
          `  ${symbol.cnxScopedName} (${DeclarationSite.display(symbol.sourceFile, symbol.span.line)})`,
      )
      .join("\n");

    return {
      code: "E0204",
      symbolName: group[0].name,
      definitions: [...group],
      severity: "error",
      sourceFile: group[0].sourceFile,
      line: group[0].span.line,
      // #1318: the symbol's own column, not a hardcoded 0.
      column: group[0].span.column,
      message:
        `External identifiers are not distinct within the target's ` +
        `${limit} significant characters (MISRA C:2012 Rule 5.1). ` +
        `All of these generate an identifier beginning '${shared}':\n${locations}\n` +
        `  Shorten the scope name or the member names so the first ${limit} ` +
        `characters differ.`,
    };
  }

  // ========================================================================
  // Struct Field Information
  // ========================================================================

  /**
   * Add struct field information.
   * Issue #981: Accept (number | string)[] for arrayDimensions to support macro-sized arrays.
   * @param structName Name of the struct
   * @param fieldName Name of the field
   * @param fieldType Type of the field (e.g., "uint32_t")
   * @param arrayDimensions Optional array dimensions - numbers for resolved, strings for macros
   * @param bitWidth A bit-field's declared width (#1975 review)
   * @param sourceFile The file that declares the struct (#2474)
   * @param hasDefaultValue A C++ default member initializer (ADR-015)
   */
  addStructField(
    structName: string,
    fieldName: string,
    fieldType: string,
    arrayDimensions: readonly (number | string)[] | undefined,
    bitWidth: number | string | undefined,
    sourceFile: string,
    hasDefaultValue = false,
  ): void {
    let fields = this.structFields.get(structName);
    if (!fields) {
      fields = new Map();
      this.structFields.set(structName, fields);
    }

    // Copy to mutable array for storage
    const info: IStructFieldInfo = {
      type: fieldType,
      arrayDimensions: arrayDimensions ? [...arrayDimensions] : undefined,
      ...(bitWidth !== undefined && { bitWidth }),
      ...(hasDefaultValue && { hasDefaultValue }),
    };
    fields.set(fieldName, info);
    this.fieldsDeclaredIn(structName, sourceFile).set(fieldName, info);
  }

  /** The fields `sourceFile` declares for `structName`, created empty (#2474) */
  private fieldsDeclaredIn(
    structName: string,
    sourceFile: string,
  ): Map<string, IStructFieldInfo> {
    let byFile = this.structFieldsByFile.get(structName);
    if (!byFile) {
      byFile = new Map();
      this.structFieldsByFile.set(structName, byFile);
    }
    let fields = byFile.get(sourceFile);
    if (!fields) {
      fields = new Map();
      byFile.set(sourceFile, fields);
    }
    return fields;
  }

  /**
   * The fields `sourceFile` itself declares for `structName` (#2474);
   * undefined when it declares no such struct
   */
  getStructFieldsDeclaredIn(
    structName: string,
    sourceFile: string,
  ): Map<string, IStructFieldInfo> | undefined {
    return this.structFieldsByFile.get(structName)?.get(sourceFile);
  }

  /**
   * A header array's dimension written with its header's macros,
   * `table[SENSOR_COUNT]`, settled once to the count C reads, the way
   * `settleBitFieldWidths` settles a width: `countOf` answers for the
   * dimension's text and the header that declares it, or why cnx cannot
   * read it, and then the text stays for C to fold and the why is kept for
   * the error a use of the count earns.
   */
  /**
   * #2541: each header function's parameter whose type names a data pointer
   * through a typedef records that pointer (`spelledPointer`), and one whose
   * type names an array is recorded as that array (#1609), so every pass that
   * asks what the parameter points to reads one answer. The typedef is read as
   * the function's own header reads it: that header's declarations first
   * (#2474).
   */
  settleParameterTypedefs(): void {
    const readers = new Map<string, SymbolTable>();
    this.resettle((symbol) => {
      if (symbol.kind !== "function" || symbol.parameters === undefined) {
        return symbol;
      }
      let reader = readers.get(symbol.sourceFile);
      if (reader === undefined) {
        reader = this.viewFrom(new Set([symbol.sourceFile]));
        readers.set(symbol.sourceFile, reader);
      }
      let changed = false;
      const parameters = symbol.parameters.map((parameter) => {
        const array = reader.spelledArrayOf(parameter);
        const spelledPointer =
          array === null ? reader.spelledPointerOf(parameter) : null;
        const settled = {
          ...parameter,
          ...array,
          ...(spelledPointer !== null && { spelledPointer }),
        };
        const functionPointer = CFunctionType.readingOfParameter(
          settled,
          reader,
        );
        changed = true;
        return { ...settled, functionPointer };
      });
      return changed ? { ...symbol, parameters } : symbol;
    });
  }

  /**
   * Replaces each C and C++ symbol in every index with what `settle` makes
   * of it, the same object in each index that holds it
   */
  private resettle(
    settle: (symbol: TCSymbol | TCppSymbol) => TCSymbol | TCppSymbol,
  ): void {
    const replaced = new Map<TCSymbol | TCppSymbol, TCSymbol | TCppSymbol>();
    const settled = <T extends TCSymbol | TCppSymbol>(symbol: T): T => {
      let next = replaced.get(symbol);
      if (next === undefined) {
        next = settle(symbol);
        replaced.set(symbol, next);
      }
      return next as T;
    };
    for (const index of [this.cSymbols, this.cSymbolsByFile]) {
      for (const list of index.values()) {
        list.forEach((symbol, i) => (list[i] = settled(symbol)));
      }
    }
    for (const index of [
      this.cppSymbols,
      this.cppSymbolsByFile,
      ...this.cppMembers.values(),
    ]) {
      for (const list of index.values()) {
        list.forEach((symbol, i) => (list[i] = settled(symbol)));
      }
    }
  }

  settleArrayDimensions(
    countOf: (
      text: string,
      header: string,
      structName?: string,
    ) => number | IUnreadBitWidth,
  ): void {
    const settle = (
      dimensions: ReadonlyArray<number | string>,
      header: string,
      structName?: string,
    ): ReadonlyArray<number | string> => {
      if (!dimensions.some((d) => typeof d === "string" && d !== "")) {
        return dimensions;
      }
      return dimensions.map((d) => {
        if (typeof d !== "string" || d === "") return d;
        const count = countOf(d, header, structName);
        if (typeof count === "number") return count;
        this.unreadDimensions.set(SymbolTable.dimensionKey(header, d), count);
        return d;
      });
    };
    this.resettle((symbol) => {
      if (
        (symbol.kind === "variable" || symbol.kind === "type") &&
        "arrayDimensions" in symbol &&
        symbol.arrayDimensions !== undefined
      ) {
        const dimensions = settle(symbol.arrayDimensions, symbol.sourceFile);
        if (dimensions !== symbol.arrayDimensions) {
          return { ...symbol, arrayDimensions: dimensions };
        }
      }
      return symbol;
    });
    const settleFields = (
      fields: Map<string, IStructFieldInfo>,
      header: string,
      structName: string,
    ): void => {
      for (const [name, info] of fields) {
        if (info.arrayDimensions === undefined) continue;
        const dimensions = settle(info.arrayDimensions, header, structName);
        if (dimensions !== info.arrayDimensions) {
          fields.set(name, { ...info, arrayDimensions: [...dimensions] });
        }
      }
    };
    for (const [structName, fields] of this.structFields) {
      const header =
        this.getCSymbol(structName)?.sourceFile ??
        this.getCppSymbol(structName)?.sourceFile;
      if (header !== undefined) settleFields(fields, header, structName);
    }
    // #2474: a file's view reads the fields its own header declares, sized
    // through the macros of the files that include that header
    for (const [structName, byFile] of this.structFieldsByFile) {
      for (const [header, fields] of byFile) {
        settleFields(fields, header, structName);
      }
    }
  }

  /**
   * #2494: each bit-field width written as an expression, `1 + 2` or
   * `MODE_BITS`, settled to the number C reads, where cnx can read it
   */
  settleBitFieldWidths(
    widthOf: (
      text: string,
      structName: string,
      header: string | undefined,
    ) => number | IUnreadBitWidth,
  ): void {
    const settled = new Map<string, number | IUnreadBitWidth>();
    const settle = (
      structName: string,
      fields: Map<string, IStructFieldInfo>,
      header?: string,
    ): void => {
      for (const [name, info] of fields) {
        if (typeof info.bitWidth !== "string") continue;
        const key = JSON.stringify([structName, header, info.bitWidth]);
        const width =
          settled.get(key) ?? widthOf(info.bitWidth, structName, header);
        settled.set(key, width);
        fields.set(
          name,
          typeof width === "number"
            ? { ...info, bitWidth: width }
            : { ...info, bitWidthUnread: width },
        );
      }
    };
    for (const [structName, fields] of this.structFields) {
      settle(structName, fields);
    }
    // #2474: a file's view reads the fields its own header declares, whose
    // width is read through the macros of the files that include that header
    for (const [structName, byFile] of this.structFieldsByFile) {
      for (const [header, fields] of byFile) {
        settle(structName, fields, header);
      }
    }
  }

  /**
   * Get struct field info (type and array dimensions)
   * @param structName Name of the struct
   * @param fieldName Name of the field
   * @returns Field info or undefined if not found
   * @public reached by structural conformance through IForeignSymbolLookup; no caller names SymbolTable
   */
  getStructFieldInfo(
    structName: string,
    fieldName: string,
  ): IStructFieldInfo | undefined {
    return this.getStructFields(structName)?.get(fieldName);
  }

  /**
   * Get all fields for a struct
   * @param structName Name of the struct
   * @returns Map of field names to field info, or undefined if struct not found
   * @public reached by structural conformance through IForeignSymbolLookup and IStructFieldLookup; no caller names SymbolTable
   */
  getStructFields(
    structName: string,
  ): Map<string, IStructFieldInfo> | undefined {
    const fields = this.headerStructFields(structName);
    if (fields === undefined) return undefined;
    const header = this.getStructHeader(structName);
    const renamed = (name: string): string | null => {
      const macro = this.memberMacro(header, name);
      return macro?.effect === "renames" ? macro.name : null;
    };
    // Devin, #2746: a member a macro in force at it renames, `int32_t
    // NAMED_VALUE;` under `#define NAMED_VALUE value`, is the member `value`,
    // which a program writes, reads and lists
    if (![...fields.keys()].some((name) => renamed(name) !== null)) {
      return fields;
    }
    return new Map(
      [...fields].map(([name, info]) => [renamed(name) ?? name, info]),
    );
  }

  /** `structName`'s fields as the header a table reads writes their names */
  private headerStructFields(
    structName: string,
  ): Map<string, IStructFieldInfo> | undefined {
    const header = this.viewedStructHeader(structName);
    if (header === null) return undefined;
    return header === undefined
      ? this.structFields.get(structName)
      : this.structFieldsByFile.get(structName)?.get(header);
  }

  /**
   * What a macro the reading file's compile ends with did to `member` of a
   * struct `header` declares (Devin, #2746). Expanded at every use the header
   * writes of the name, it was in force at the member and does what its body
   * does. Expanded at none, it came after the member, which is declared as
   * written and hidden by it. Expanded at some, or in a header the compile
   * did not read, cnx cannot say what the compiler declared: it reshapes.
   * One whose expansion can hold its own name is not told by the count:
   * its effect stays unknown.
   */
  private memberMacro(
    header: string | null,
    member: string,
  ): TMemberMacro | null {
    const effect = this.memberMacros.effects.get(member);
    if (effect === undefined || effect.effect === "unknown") {
      return effect ?? null;
    }
    const expanded =
      header === null ? undefined : this.memberMacros.expandedIn.get(header);
    if (expanded === undefined) return RESHAPES;
    const use = expanded.get(member);
    if (use === undefined) return HIDES;
    return use === "everywhere" ? effect : RESHAPES;
  }

  /**
   * #2474: the header whose `structName` a view reads, as `getCOverloads`
   * puts that header's declaration first: the first it reads that declares
   * the struct's fields. Null where a header it reads names it otherwise
   * (`typedef uint32_t Pair;`), so it is no struct here. Undefined for the
   * run-wide table, and for a view that reads no header naming it, both of
   * which read every header's. Fields and layout ask it alike (#2736).
   */
  private viewedStructHeader(structName: string): string | null | undefined {
    const headers = this.visibleHeaders;
    if (headers === null) return undefined;
    for (const file of this.structFieldsByFile.get(structName)?.keys() ?? []) {
      if (headers.has(file)) return file;
    }
    const declared = [
      ...(this.cSymbols.get(structName) ?? []),
      ...(this.cppSymbols.get(structName) ?? []),
    ];
    return declared.some((symbol) => headers.has(symbol.sourceFile))
      ? null
      : undefined;
  }

  /**
   * Get struct field types as a simple map (fieldName -> typeName).
   * Used by code generation for nested struct initializers.
   * @param structName Name of the struct
   * @returns Map of field names to type strings, or undefined if struct not found
   */
  getStructFieldTypes(structName: string): Map<string, string> | undefined {
    const fields = this.getStructFields(structName);
    if (!fields) return undefined;

    const result = new Map<string, string>();
    for (const [fieldName, info] of fields) {
      result.set(fieldName, info.type);
    }
    return result;
  }

  /**
   * Get all struct fields for cache serialization
   * @returns Map of struct name -> (field name -> field info)
   */
  getAllStructFields(): Map<string, Map<string, IStructFieldInfo>> {
    return this.structFields;
  }

  /**
   * Restore struct fields from cache
   * Merges cached fields into the existing structFields map
   * @param fields Map of struct name -> (field name -> field info)
   * @param sourceFile The header that declared them (#2474)
   */
  restoreStructFields(
    fields: Map<string, Map<string, IStructFieldInfo>>,
    sourceFile: string,
  ): void {
    for (const [structName, fieldMap] of fields) {
      let existingFields = this.structFields.get(structName);
      if (!existingFields) {
        existingFields = new Map();
        this.structFields.set(structName, existingFields);
      }
      const declared = this.fieldsDeclaredIn(structName, sourceFile);
      for (const [fieldName, fieldInfo] of fieldMap) {
        existingFields.set(fieldName, fieldInfo);
        declared.set(fieldName, fieldInfo);
      }
    }
  }

  /**
   * The structs a source file defines: each symbol it declares that has
   * fields, and (#2602) each struct or union with no name whose members it
   * declares, which is no symbol and is named by the text spelling it
   * @param file Source file path
   */
  getStructNamesByFile(file: string): string[] {
    const named = this.getSymbolsByFile(file)
      .map((symbol) => symbol.name)
      .filter((name) => this.structFields.has(name));
    const unnamed = [...this.structFieldsByFile].flatMap(([name, byFile]) =>
      byFile.has(file) && AnonymousStructName.is(name) ? [name] : [],
    );
    return [...named, ...unnamed];
  }

  // ========================================================================
  // Struct Keyword
  // ========================================================================

  /**
   * Whether C names `structName` with the `struct` keyword (#196): a
   * declaration of it this table's reader reads is a tag with no typedef,
   * `struct Name { ... }`. Each C struct symbol records that of its own
   * declaration, so a file reads it in its own headers (#2745): with the tag
   * `struct cfg` in one header and `typedef struct { ... } cfg;` in another,
   * a file that includes only the second spells `cfg`.
   */
  checkNeedsStructKeyword(structName: string): boolean {
    return this.poolOf(this.cSymbols.get(structName) ?? []).some(
      (symbol) =>
        symbol.kind === "struct" && symbol.needsStructKeyword === true,
    );
  }

  // ========================================================================
  // Struct Symbol State (Issue #948, #958) — immer-managed, additive only
  // ========================================================================

  /**
   * Issue #1225: capture `header`'s struct state for its cache record: the
   * facts it recorded while it was declared (`declaring`), and no other
   * header's (Devin, #2746).
   *
   * The return type is derived from `IStructSymbolState`, so a field added
   * there makes this method fail to compile until it is written here. That
   * replaces a hand-maintained capture list which silently omitted
   * `pointerTypedefs` when #1164 added it — a warm-cache build then emitted a
   * header that contradicted the real typedef.
   */
  serializeStructState(
    header: string,
  ): TJsonSafe<Required<IStructSymbolState>> {
    return SymbolTable.serialize(
      this.structStateByHeader.get(header) ?? createInitialStructState(),
    );
  }

  /** `state` as JSON can hold it */
  private static serialize(
    state: IStructSymbolState,
  ): TJsonSafe<Required<IStructSymbolState>> {
    return {
      opaqueTypes: Array.from(state.opaqueTypes),
      typedefToTag: Array.from(state.typedefToTag),
      structTagsWithBodies: Array.from(state.structTagsWithBodies),
      pointerTypedefs: Array.from(state.pointerTypedefs),
      structLayoutsByFile: Array.from(
        state.structLayoutsByFile,
        ([structName, byFile]): [string, Array<[string, TStructLayout]>] => [
          structName,
          Array.from(byFile),
        ],
      ),
      structsWithUnlistedMembersByFile: Array.from(
        state.structsWithUnlistedMembersByFile,
        ([structName, headers]): [string, string[]] => [
          structName,
          Array.from(headers),
        ],
      ),
    };
  }

  /**
   * Issue #1225: the keys `serializeStructState` produces.
   *
   * Derived by running the serializer rather than listing them, so it cannot
   * fall behind the interface. Two callers need it and must agree: the reader
   * that validates an entry's struct state, and the cache-config fingerprint
   * that invalidates entries written under an older shape.
   */
  static structStateKeys(): string[] {
    return Object.keys(SymbolTable.serialize(createInitialStructState()));
  }

  /**
   * Issue #1225: restore struct state from the cache.
   *
   * Additive, like every other mutation of this state: a warm build merges
   * cached facts into whatever the current run has already learned.
   *
   * Coverage is enforced twice. The `IStructSymbolState` annotation below
   * fails to compile if a field is not revived, and `mergeStructState` walks
   * the object rather than naming fields, so it cannot skip one.
   */
  restoreStructState(state: TJsonSafe<Required<IStructSymbolState>>): void {
    const revived: Required<IStructSymbolState> = {
      opaqueTypes: new Set(state.opaqueTypes),
      typedefToTag: new Map(state.typedefToTag),
      structTagsWithBodies: new Set(state.structTagsWithBodies),
      pointerTypedefs: new Set(state.pointerTypedefs),
      structLayoutsByFile: new Map(
        state.structLayoutsByFile.map(
          ([structName, byFile]): [string, Map<string, TStructLayout>] => [
            structName,
            new Map(byFile.filter(SymbolTable.isLayoutEntry)),
          ],
        ),
      ),
      structsWithUnlistedMembersByFile: new Map(
        state.structsWithUnlistedMembersByFile.map(
          ([structName, headers]): [string, Set<string>] => [
            structName,
            new Set(headers),
          ],
        ),
      ),
    };

    this.structState = produce(this.structState, (draft) => {
      SymbolTable.mergeStructState(draft, revived);
    });
  }

  /** #1975: a cached header's layout entry, read back from JSON */
  private static isLayoutEntry(
    entry: readonly [string, string],
  ): entry is [string, TStructLayout] {
    return STRUCT_LAYOUTS.has(entry[1]);
  }

  /**
   * Run `declare` as the declaration of `header`: each struct fact recorded
   * meanwhile is that header's own, which `serializeStructState` gives its
   * cache record (Devin, #2746)
   */
  declaring<T>(header: string, declare: () => T): T {
    const outer = this.declaringHeader;
    this.declaringHeader = header;
    try {
      return declare();
    } finally {
      this.declaringHeader = outer;
    }
  }

  /**
   * The one way a struct fact is recorded: into the table's state, and the
   * state of the header `declaring` is declaring, when there is one
   */
  private recordStructFact(record: (draft: IStructSymbolState) => void): void {
    this.structState = produce(this.structState, record);
    const header = this.declaringHeader;
    if (header === null) return;
    const own =
      this.structStateByHeader.get(header) ?? createInitialStructState();
    this.structStateByHeader.set(header, produce(own, record));
  }

  /**
   * Merge every field of `incoming` into `draft`.
   *
   * Deliberately generic: it reads the keys off the object instead of listing
   * them, so a new field is merged without anyone editing this method. The
   * throw is the counterpart — a field that is neither a Set nor a Map has no
   * merge rule, and failing loudly beats the silent skip that produced #1225.
   */
  private static mergeStructState(
    draft: IStructSymbolState,
    incoming: IStructSymbolState,
  ): void {
    // Safe: `incoming` is built from an IStructSymbolState-annotated literal
    // directly above, so its own keys are exactly the interface's keys.
    const keys = Object.keys(incoming) as Array<keyof IStructSymbolState>;

    for (const key of keys) {
      const target = draft[key];
      const source = incoming[key];

      if (target instanceof Set && source instanceof Set) {
        for (const member of source) {
          target.add(member);
        }
      } else if (target instanceof Map && source instanceof Map) {
        SymbolTable.mergeMap(target, source);
      } else {
        // A field with no merge rule would be skipped in silence, which is how
        // #1225 happened. Add the rule above.
        invariant(
          false,
          `every struct-state field has a merge rule, "${key}" included`,
        );
      }
    }
  }

  /**
   * `mergeStructState`'s rule for a Map: entry by entry, and a Map of Maps
   * (a struct's layouts by header) to the inner entry, so a cached header's
   * fact joins the ones the table holds rather than replacing them
   */
  private static mergeMap(
    into: Map<unknown, unknown>,
    source: ReadonlyMap<unknown, unknown>,
  ): void {
    for (const [entryKey, entryValue] of source) {
      const held = into.get(entryKey);
      if (held instanceof Map && entryValue instanceof Map) {
        SymbolTable.mergeMap(held, entryValue);
      } else if (held instanceof Set && entryValue instanceof Set) {
        for (const member of entryValue) held.add(member);
      } else {
        into.set(entryKey, entryValue);
      }
    }
  }

  /**
   * Issue #948: Mark a typedef as aliasing an opaque (forward-declared) struct type.
   * @param typeName Typedef name (e.g., "widget_t")
   */
  markOpaqueType(typeName: string): void {
    this.recordStructFact((draft) => {
      draft.opaqueTypes.add(typeName);
    });
  }

  /**
   * #2494 review: the macros the header at `path` `#undef`s. Kept by header,
   * not in the struct state, so a header's cache record holds its own.
   * Additive: a recovered slice of the header, already preprocessed, has no
   * `#undef` left to report, and must not erase the header's.
   */
  markUndefinedMacros(path: string, names: readonly string[]): void {
    const known = this.undefinedMacrosByFile.get(path) ?? [];
    this.undefinedMacrosByFile.set(path, [...new Set([...known, ...names])]);
  }

  /** #2494 review: the macros the header at `path` `#undef`s */
  undefinedMacrosOf(path: string): readonly string[] {
    return this.undefinedMacrosByFile.get(path) ?? [];
  }

  /** #2494 review: macros a header `#undef`s, of the headers `counts` keeps */
  undefinedMacros(counts: (path: string) => boolean): ReadonlySet<string> {
    return new Set(
      [...this.undefinedMacrosByFile].flatMap(([path, names]) =>
        counts(path) ? names : [],
      ),
    );
  }

  /**
   * Issue #957/#1164: record a typedef of a pointer to a struct.
   */
  markPointerTypedef(typeName: string): void {
    this.recordStructFact((draft) => {
      draft.pointerTypedefs.add(typeName);
    });
  }

  /**
   * Issue #957/#1164: is this typedef a pointer to a struct?
   *
   * Such a type must never be forward-declared as `typedef struct X X;` -- the
   * header has to include the one that defines it.
   */
  isPointerTypedef(typeName: string): boolean {
    return this.structState.pointerTypedefs.has(typeName);
  }

  /**
   * Issue #948/#958: Check if a typedef aliases a truly opaque struct type.
   * Query-time resolution: if the underlying struct tag has a body, it's not opaque.
   * @param typeName Typedef name
   * @returns true if the type is opaque (forward-declared with no body found)
   */
  isOpaqueType(typeName: string): boolean {
    // #1511: the rule is shared with 1.4 Resolve, which authors this as a fact
    // of the whole program; 1.4's parameter stamp (#1722) reads that. This is
    // the same rule over the same marks, for the readers that hold a table:
    // #985 phantom-body recovery (a throwaway table), `ForeignTypeFacts`'
    // struct checks, and `ForeignTypeFacts.isHandleType` (ADR-030). There used
    // to be a second mark, `typedefStructTypes`, set under the identical
    // condition and resolved by a copy of this rule; one mark and one rule
    // mean a handle parameter's signature and call site cannot disagree.
    return OpaqueTypeResolution.isOpaque(
      typeName,
      this.structState.opaqueTypes,
      this.structState.typedefToTag,
      this.structState.structTagsWithBodies,
    );
  }

  /**
   * Every typedef-to-struct-tag pairing, for whoever must resolve opacity.
   *
   * #1511: the resolution moved to 1.4 Resolve, which needs the mapping rather
   * than one lookup at a time. Exposed as the pairs it is stored as.
   */
  getAllTypedefToTag(): Array<[string, string]> {
    return [...this.structState.typedefToTag.entries()];
  }

  /**
   * Issue #948: Get all opaque type names for cache serialization.
   * Returns the raw set — resolution happens at query time via isOpaqueType().
   * @returns Array of opaque typedef names
   */
  getAllOpaqueTypes(): string[] {
    return Array.from(this.structState.opaqueTypes);
  }

  /**
   * Issue #948: Register a struct tag -> typedef name relationship.
   * Called when processing: typedef struct _foo foo_t;
   * Stored typedef→tag: every decision reads it that way (#1418 deleted the
   * tag→typedef copy, which nothing in production read).
   * @param structTag The struct tag name (e.g., "_foo")
   * @param typedefName The typedef alias name (e.g., "foo_t")
   */
  registerStructTagAlias(structTag: string, typedefName: string): void {
    this.recordStructFact((draft) => {
      draft.typedefToTag.set(typedefName, structTag);
    });
  }

  /**
   * Issue #958: Record that a struct tag has a full definition (body).
   * Used by query-time resolution: opaque types with bodies are not truly opaque.
   * @param structTag The struct tag name (e.g., "_widget_t")
   */
  markStructTagHasBody(structTag: string): void {
    this.recordStructFact((draft) => {
      draft.structTagsWithBodies.add(structTag);
    });
  }

  /**
   * Issue #985: Clear a struct tag's recorded body. Used by external-declaration
   * recovery to undo a PHANTOM body — one fabricated by ANTLR error-recovery when
   * the normal pass parsed a header's huge preprocessed blob — so a type the
   * clean per-file re-parse proves opaque (e.g. lvgl `lv_obj_t`) resolves as
   * opaque again (and codegen uses a pointer).
   * @param structTag The struct tag name (e.g., "_lv_obj_t")
   */
  clearStructTagHasBody(structTag: string): void {
    if (!this.structState.structTagsWithBodies.has(structTag)) return;
    this.recordStructFact((draft) => {
      draft.structTagsWithBodies.delete(structTag);
    });
  }

  /** #1975: record why `structName`'s members do not sum to its length */
  setStructLayout(
    structName: string,
    layout: TStructLayout,
    sourceFile: string,
  ): void {
    this.recordStructFact((draft) => {
      const byFile = draft.structLayoutsByFile.get(structName);
      if (byFile === undefined) {
        draft.structLayoutsByFile.set(
          structName,
          new Map([[sourceFile, layout]]),
        );
      } else {
        byFile.set(sourceFile, layout);
      }
    });
  }

  /**
   * #1975: why `structName` has no length, or null when its fields sum. A
   * view reads it from the header whose fields it reads (#2736). The
   * run-wide table, and a view that reads no header naming it, read the
   * fields of every header, merged a field at a time (`addStructField`); a
   * merged set sums only when every declaration in it does, so they read
   * any header's layout. The last header's would be wrong: a union `Gauge`
   * `{a, b}` and then a struct `Gauge` `{a}` merge to `{a, b}`, which the
   * struct's "sums" would make two fields long where it declares one.
   */
  getStructLayout(structName: string): TStructLayout | null {
    const recorded = this.recordedStructLayout(structName);
    if (recorded !== null) return recorded;
    const doubt = this.membersInDoubt(structName);
    if (doubt === "disputed") return doubt;
    return doubt === "reshapes" ? "unrecorded-member" : null;
  }

  /** The layout the header whose fields a table reads recorded, or null */
  private recordedStructLayout(structName: string): TStructLayout | null {
    const header = this.viewedStructHeader(structName);
    if (header === null) return null;
    const byFile = this.structState.structLayoutsByFile.get(structName);
    if (byFile === undefined) return null;
    if (header !== undefined) return byFile.get(header) ?? null;
    return [...byFile.values()][0] ?? null;
  }

  /**
   * Why the fields a table reads of `structName` may not be the members the
   * compiler declares, where the header that declares them does not say so
   * itself: the header is one the .cnx files that include it read
   * differently (#2514), so its fields are one file's reading of it; or a
   * field is named by a macro the reading file's compiler ends with
   * (`memberMacro`, Devin, #2746) that reshapes it, or whose effect on it is
   * unknown. A macro that renames a member leaves no doubt: the member is
   * read under the name it expands to (`getStructFields`); nor does one
   * that hides it, which is declared as written, and which a program cannot
   * name, since the generated C names what the macro expands to (E0963).
   * Null where none holds. Decided here, as each file reads the table,
   * because none is a fact of the header alone.
   */
  private membersInDoubt(structName: string): "disputed" | "reshapes" | null {
    const viewed = this.viewedStructHeader(structName);
    const read =
      typeof viewed === "string"
        ? [viewed]
        : [...(this.structFieldsByFile.get(structName)?.keys() ?? [])];
    if (read.some((header) => this.disputedHeaders.has(header))) {
      return "disputed";
    }
    const header = this.getStructHeader(structName);
    const fields = this.headerStructFields(structName)?.keys() ?? [];
    for (const field of fields) {
      const macro = this.memberMacro(header, field)?.effect;
      if (macro === "reshapes" || macro === "unknown") return "reshapes";
    }
    return null;
  }

  /** Record that `sourceFile` declares `structName` with a member its fields do not list */
  markStructMembersUnlisted(structName: string, sourceFile: string): void {
    this.recordStructFact((draft) => {
      const headers = draft.structsWithUnlistedMembersByFile.get(structName);
      if (headers === undefined) {
        draft.structsWithUnlistedMembersByFile.set(
          structName,
          new Set([sourceFile]),
        );
      } else {
        headers.add(sourceFile);
      }
    });
  }

  /**
   * Whether `structName`'s fields are every member it declares, read from
   * the header whose fields a view reads, as `getStructLayout` is (#2736).
   * The run-wide table, and a view that reads no header naming it, merge
   * every header's fields, so they list every member only when every
   * header's declaration does.
   */
  structMembersListed(structName: string): boolean {
    if (this.membersInDoubt(structName) !== null) return false;
    const headers =
      this.structState.structsWithUnlistedMembersByFile.get(structName);
    if (headers === undefined) return true;
    const header = this.viewedStructHeader(structName);
    return typeof header === "string" ? !headers.has(header) : false;
  }

  /**
   * The header whose fields a view reads for `structName` (`viewedStructHeader`).
   * The run-wide table, and a view that reads no header naming it, take the
   * first header that declares its fields. A struct a header nests with no
   * name has fields and so a header, but no declaration. Null where no
   * header declares its fields.
   */
  getStructHeader(structName: string): string | null {
    const viewed = this.viewedStructHeader(structName);
    const header =
      viewed === undefined
        ? this.structFieldsByFile.get(structName)?.keys().next().value
        : viewed;
    return header ?? null;
  }

  /**
   * #2061: `structName`'s declaration in the header whose fields a view
   * reads (`viewedStructHeader`), so a diagnostic about its fields names the
   * declaration they came from. The run-wide table, and a view that reads no
   * header naming it, take the first header that declares its fields, as
   * they take its fields. Null where no header declares them.
   */
  getStructDeclaration(structName: string): TCSymbol | TCppSymbol | null {
    const header = this.getStructHeader(structName);
    if (header === null) return null;
    const declared = [
      ...(this.cSymbols.get(structName) ?? []),
      ...(this.cppSymbols.get(structName) ?? []),
    ];
    return (
      declared.find(
        (symbol) =>
          symbol.sourceFile === header &&
          (symbol.kind === "struct" || symbol.kind === "class"),
      ) ?? null
    );
  }

  /** Issue #985: The struct tag a typedef aliases, if any (e.g. lv_obj_t -> _lv_obj_t). */
  getStructTagForTypedef(typedefName: string): string | undefined {
    return this.structState.typedefToTag.get(typedefName);
  }

  /**
   * Issue #958: Get all struct tags with bodies for cache serialization.
   * @returns Array of struct tag names
   */
  getAllStructTagsWithBodies(): string[] {
    return Array.from(this.structState.structTagsWithBodies);
  }

  // ========================================================================
  // Issue #958: Typedef Struct Type Tracking
  // ========================================================================

  // ========================================================================
  // Enum Bit Width Tracking
  // ========================================================================

  /**
   * Issue #208: Add enum bit width for a typed enum
   * @param enumName Name of the enum (e.g., "EPressureType")
   * @param bitWidth Bit width from backing type (e.g., 8 for uint8_t)
   */
  addEnumBitWidth(enumName: string, bitWidth: number): void {
    this.enumBitWidth.set(enumName, bitWidth);
  }

  /**
   * Issue #208: Get enum bit width for a typed enum
   * @param enumName Name of the enum
   * @returns Bit width or undefined if not a typed enum
   */
  getEnumBitWidth(enumName: string): number | undefined {
    return this.enumBitWidth.get(enumName);
  }

  /**
   * Issue #208: Get all enum bit widths for cache serialization
   * @returns Map of enum name -> bit width
   */
  getAllEnumBitWidths(): Map<string, number> {
    return this.enumBitWidth;
  }

  /**
   * Issue #208: Restore enum bit widths from cache
   * @param bitWidths Map of enum name -> bit width
   */
  restoreEnumBitWidths(bitWidths: Map<string, number>): void {
    for (const [enumName, width] of bitWidths) {
      this.enumBitWidth.set(enumName, width);
    }
  }

  // ========================================================================
  // External Array Dimension Resolution
  // ========================================================================

  // ========================================================================
  // Clear / Reset
  // ========================================================================
}

export default SymbolTable;
