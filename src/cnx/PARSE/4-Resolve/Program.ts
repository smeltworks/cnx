/**
 * 1.4 Resolve — builds `Program` from what every file declared.
 *
 * Declare emits one `IFileSymbols` per file, each computable with only that
 * file's parse tree open. Resolve is the first point at which the whole program
 * exists, so it is the first point at which a cross-file question has an
 * answer. Two things follow, and they are the whole pass:
 *
 *   - the scope types each file can see, combined from the `declaredScopeTypes`
 *     of the file and its include closure, which is the fact Declare used to be
 *     handed as a parameter; and
 *   - settling every `TDeferredType` against its own file's answer, which is
 *     the ADR-057 resolution Declare could not perform.
 *
 * Building and settling are one step on purpose. A `Program` holding unsettled
 * symbols would be an artifact that says "complete" and is not, and every
 * consumer would have to remember to settle first -- the shape that makes an
 * invariant unenforceable. `build` begins with `settleFiles`; a caller with no
 * run, which cannot build a program, reads `settleFiles` alone (#2036), so
 * there is still one settling and nothing holds a program before it.
 *
 * `docs/architecture/symbol-store-prior-art.md` governs the design:
 * normalization as discipline in plain TypeScript, the SQL engine rejected on
 * criterion 3 before its dependency cost, and the raw tables hidden by simply
 * not declaring them on `IProgram`.
 */

import type ICallbackWiring from "../../types/ICallbackWiring";
import LexicalFrames from "./LexicalFrames";
import type ILexicalFrame from "../../types/ILexicalFrame";
import type ILocalDeclaration from "../../types/ILocalDeclaration";
import type ISourceSpan from "../../types/ISourceSpan";
import type TChainRoot from "../../types/TChainRoot";
import type TValueBinding from "../../types/TValueBinding";
import ResolvedTarget from "../../utils/ResolvedTarget";
import ExpandedCount from "./ExpandedCount";
import HeaderMacros from "./HeaderMacros";
import MacroArgumentUse from "./MacroArgumentUse";
import HeaderTypeReadings from "./HeaderTypeReadings";
import type THeaderTypeReader from "../../types/THeaderTypeReader";
import HeaderReading from "../../utils/HeaderReading";
import TypeHead from "../../utils/TypeHead";
import ScopeFunctions from "./ScopeFunctions";
import type TRunTarget from "../../types/TRunTarget";
import invariant from "../../utils/invariant";
import emittedLocalName from "../../utils/emittedLocalName";
import type TMemberLookup from "../../types/TMemberLookup";
import type TAnySymbol from "../../types/symbols/TAnySymbol";
import type ISourceSite from "../../types/ISourceSite";
import BindingSite from "../../utils/BindingSite";
import type IFunctionSymbol from "../../types/symbols/IFunctionSymbol";
import type TType from "../../types/TType";
import type TDefinedAt from "../../utils/types/TDefinedAt";
import DefinitionPoint from "../../utils/DefinitionPoint";
import type IScopeSymbol from "../../types/symbols/IScopeSymbol";
import type IFileSymbols from "../../types/IFileSymbols";
import type IStructFieldInfo from "../../types/symbols/IStructFieldInfo";
import type IResolvedSymbols from "../../types/IResolvedSymbols";
import type IForeignOrigin from "../../types/IForeignOrigin";
import ESourceLanguage from "../../utils/types/ESourceLanguage";
import type IProgram from "../../types/IProgram";
import type TSymbol from "../../types/symbols/TSymbol";
import type IParameterInfo from "../../types/symbols/IParameterInfo";
import DeferredTypes from "./DeferredTypes";
import ConstantFold from "../../utils/ConstantFold";
import type IFoldedConstant from "../../types/IFoldedConstant";
import OpaqueTypeResolution from "../../utils/OpaqueTypeResolution";
import SMALL_PRIMITIVES from "./SMALL_PRIMITIVES";

import TypeResolver from "../../utils/TypeResolver";
import SymbolGuards from "../../types/symbols/SymbolGuards";
import type IVariableSymbol from "../../types/symbols/IVariableSymbol";
import type IBindingFacts from "./types/IBindingFacts";
import ConflictDetector from "./ConflictDetector";
import type IForeignSymbols from "./types/IForeignSymbols";
import type IForeignValue from "./types/IForeignValue";
import type IDeclaredForeignValue from "./types/IDeclaredForeignValue";
import ForeignRedeclaration from "../../utils/ForeignRedeclaration";
import type IConflict from "../../types/IConflict";
import CallbackCompatibility from "./CallbackCompatibility";
import CallGraph from "./CallGraph";
import StructHolds from "./StructHolds";
import VariableNeeds from "./VariableNeeds";
import SourceOrder from "../../utils/SourceOrder";
import type IStructSymbol from "../../types/symbols/IStructSymbol";
import type IStructHolds from "./types/IStructHolds";
import type TTypeNotUsable from "../../types/TTypeNotUsable";
import type ICallSite from "../../types/ICallSite";
import SymbolTable from "../3-Declare/SymbolTable";
import type IUnreadBitWidth from "../../types/IUnreadBitWidth";
import type ICodeGenSymbols from "../../types/ICodeGenSymbols";
import type IProgramInputs from "./types/IProgramInputs";
import type ISettledFiles from "./types/ISettledFiles";
import type IVisibilityInput from "./types/IVisibilityInput";
import TSymbolInfoAdapter from "../3-Declare/cnx/adapters/TSymbolInfoAdapter";
import QualifiedTypeNames from "../3-Declare/cnx/QualifiedTypeNames";
import ScopeParts from "./ScopeParts";
import type IScopeParts from "../../types/IScopeParts";
import TransitiveEnumCollector from "./TransitiveEnumCollector";
import VisibleSymbols from "./VisibleSymbols";
import ConstantNames from "./ConstantNames";
import ConstantEvaluator from "../../utils/ConstantEvaluator";
import RegisterInstances from "./RegisterInstances";
import FileExports from "./FileExports";
import type IFileExports from "../../types/IFileExports";
import RegisterLayout from "../../utils/RegisterLayout";
import EnumMemberValues from "../../utils/EnumMemberValues";
import type IConstantEnvironment from "../../utils/types/IConstantEnvironment";
import type IConstantNameFacts from "./types/IConstantNameFacts";
import type ISettledConstants from "./types/ISettledConstants";
import type IFileConstantFacts from "./types/IFileConstantFacts";
import type IEnumSymbol from "../../types/symbols/IEnumSymbol";
import type ISourcePosition from "../../utils/types/ISourcePosition";
import type TConstExpr from "../../types/TConstExpr";
import type TConstResult from "../../types/TConstResult";
import type IConstTarget from "../../types/IConstTarget";
import type TEnumMemberValue from "../../types/TEnumMemberValue";
import type TSettledConst from "../../types/TSettledConst";
import type THeaderMacro from "../../types/THeaderMacro";
import OverflowBounds from "../../utils/OverflowBounds";
import ScopeUtils from "../../utils/ScopeUtils";
import type IOverflowBounds from "../../types/IOverflowBounds";
import type IMemberMacros from "../../types/IMemberMacros";
import type TMacroArgumentCount from "../../types/TMacroArgumentCount";
import type TMacroArgumentUse from "../../types/TMacroArgumentUse";
import ISR_TYPE_NAME from "../../utils/constants/ISR_TYPE_NAME";
import SettledCallback from "../../utils/SettledCallback";

/** Scalars ADR-006 never listed as primitives, passed by value all the same */
const BY_VALUE_SCALARS: ReadonlySet<string> = new Set([
  "f32",
  "f64",
  ISR_TYPE_NAME,
]);

/** Shared empty result, so a miss does not allocate. */
const EMPTY_NAMES: ReadonlySet<string> = new Set<string>();

/** #2531: the cnx symbols a type name can be, which make it no header's type */
const CNX_TYPE_KINDS: ReadonlySet<string> = new Set([
  "struct",
  "enum",
  "bitmap",
  "register",
]);
const EMPTY_HEADER_FIELDS: ReadonlyMap<
  string,
  ReadonlyMap<string, IStructFieldInfo>
> = new Map();

/**
 * A local as the finished program's frames hold it: already settled. Only
 * 1.4, binding over the frames while it settles them, needs another answer.
 */
/** The position a binding's value is asked with: none is read */
const NO_POSITION: ISourcePosition = { line: 0, column: 0 };

const SETTLED = (declaration: ILocalDeclaration): ILocalDeclaration =>
  declaration;

/**
 * A program with no C or C++ headers behind it.
 *
 * Spelled once rather than defaulted field-by-field: every field of
 * `IForeignSymbols` is required so that a new one cannot be forgotten at a call
 * site, and a literal here would defeat that the moment one is added.
 */
const NO_FOREIGN: IForeignSymbols = {
  c: [],
  cpp: [],
  opaqueTypedefs: EMPTY_NAMES,
  typedefToTag: new Map<string, string>(),
  structTagsWithBodies: EMPTY_NAMES,
  macros: new Map(),
  macrosUnread: EMPTY_NAMES,
  visibleMacros: new Map(),
  headerTexts: new Map(),
  memberMacros: new Map(),
  macroNames: EMPTY_NAMES,
  integerTypes: new Map<string, string>(),
  disputedHeaders: EMPTY_NAMES,
  unreadDimensions: new Map(),
};

/** A program built without include information: each file sees only itself. */
const NO_VISIBILITY: IVisibilityInput = {
  cnxIncludesByFile: new Map(),
  reachOrder: [],
};

/**
 * What decides which cnx declarations a file sees: its include closure, and
 * the scopes it declares a part of (ADR-016).
 */
type TSight = Pick<IBindingFacts, "visibleFiles" | "scopeParts">;

/** A use's position */
type TPosition = Pick<ISourceSpan, "line" | "column">;

/**
 * What settling reads of the inputs: not the run's mode. The headers' symbol
 * table and the target size a header's struct (#2076), and a caller with
 * neither has no header struct to size.
 */
type TSettleInputs = Pick<
  IProgramInputs,
  | "foreign"
  | "visibility"
  | "filesIncludingForeignHeaders"
  | "headerPathsByFile"
  | "symbolTable"
  | "target"
>;

/** No symbol views, for a closure walk that reads only the paths it visits. */
const NO_VIEWS: ReadonlyMap<string, ICodeGenSymbols> = new Map();

/** A file 1.3 spelled no qualified type for */
const EMPTY_SPELLINGS: ReadonlyMap<string, string> = new Map();
class Program {
  /**
   * Build the artifact from every declared file.
   *
   * @param files one `IFileSymbols` per file, in declaration order
   */
  static build(
    files: ReadonlyArray<IFileSymbols>,
    inputs: IProgramInputs,
  ): IProgram {
    // Destructured once, here, so the body reads exactly as it did when these
    // were positional. `IProgramInputs` says why they travel together. The
    // foreign symbols and visibility are read from the settling below, which
    // applied their defaults.
    const headerStructFields = inputs.headerStructFields ?? EMPTY_HEADER_FIELDS;
    const registry = inputs.registry ?? null;

    // #1511: one derivation over every file, before the artifact exists. Each
    // file used to be analyzed with the running total injected and its own
    // contribution extracted back out, so "does this callee modify its
    // parameter?" answered differently depending on how many files had gone
    // before; and the callback map, accumulated while rendering, was partial
    // for whichever file went first.
    // #1825: derived HERE, from what 1.3 recorded, rather than by each caller
    // and handed in. The orchestrator and the test harness both did, and the
    // harness's copy had already dropped the callback map.
    const symbolTable = inputs.symbolTable ?? new SymbolTable();
    const symbolTableFor = Program.fileViews(
      symbolTable,
      inputs.headerPathsByFile,
      (inputs.foreign ?? NO_FOREIGN).memberMacros,
    );
    const functionParamLists = new Map(
      files.flatMap((file) => [...file.parameterLists]),
    );
    // #2036: settling is its own step, which a caller with no run reads
    // alone. Everything below reads the files' settled symbols and the inputs
    // they were settled against, never a second copy of either.
    const settled = Program.settleFiles(files, inputs, symbolTableFor);
    const foreign = settled.foreign;
    const splitsList = ExpandedCount.listReader(() =>
      HeaderMacros.everyReplacement(
        foreign.headerTexts.values(),
        foreign.visibleMacros.values(),
      ),
    );
    const visibility = settled.visibility;
    const visibleFiles = settled.visibleFiles;
    const scopeParts = settled.scopeParts;
    const earlierPartFiles = ScopeParts.earlierFilesByFile(
      scopeParts,
      visibility.reachOrder,
    );
    const laterPartFiles = ScopeParts.laterFilesByFile(
      scopeParts,
      visibility.reachOrder,
    );
    const isScopeTypeVisibleFrom = settled.isScopeTypeVisibleFrom;
    const callbackTypesByFile = settled.callbackTypesByFile;
    const opaqueTypes = settled.opaqueTypes;
    const fileFacts = settled.fileFacts;
    const foreignNames = settled.foreignNames;
    const foreignNamesByFile = settled.foreignNamesByFile;
    const foreignValues = settled.foreignValues;
    const constants = settled.constants;
    const framesByFile = settled.framesByFile;
    const symbolsByFile = settled.symbolsByFile;
    const overflowBoundsByFile = Program.indexOverflowBounds(
      symbolsByFile,
      framesByFile,
      settled.castBoundsByFile,
    );
    const symbolsByCName = Program.indexByCName(symbolsByFile);
    const symbolsByIdentity = Program.indexByIdentity(symbolsByFile);
    const nominalCallbackTypes = Program.nominalCallbackTypes(symbolsByFile);
    const bound: IBindingFacts = {
      framesByFile,
      symbolsByCName,
      symbolsByIdentity,
      foreignNames,
      foreignNamesByFile,
      foreignValues,
      visibleFiles,
      scopeParts,
    };
    const bindValue = (
      sourceFile: string,
      root: TChainRoot,
      name: string,
      at: TPosition,
    ): TValueBinding | null =>
      Program.bindValue(bound, sourceFile, root, name, at);
    const memberOf = (
      sourceFile: string,
      scopePath: string,
      name: string,
    ): TSymbol | undefined =>
      Program.visibleMemberIn(bound, sourceFile, scopePath, name);
    // ADR-030: which function each call reaches, after the binding facts for
    // the same reason, and with every file's calls, since a chain of calls
    // crosses files
    const calls = CallGraph.derive(files, { bindValue, memberOf }, scopeParts);
    // ADR-030: which struct holds which, from every file's settled fields,
    // since a chain of fields crosses files as a chain of calls does
    const structHolds = StructHolds.derive(
      symbolsByFile,
      visibility.reachOrder,
    );
    // ADR-030: which variable of a scope is declared from which, after the
    // binding facts for the same reason as the calls
    const variableNeeds = VariableNeeds.derive(
      files,
      symbolsByFile,
      visibility.reachOrder,
      { bindValue, memberOf },
    );
    // ADR-030: visibility is per file for a cnx symbol as for a header's. The
    // first is seen through the file's include closure, the second only
    // where the file includes the header itself (#1881, #2275)
    const visibleSiteOf = (
      sourceFile: string,
      symbol: TAnySymbol,
    ): ISourceSite | undefined => {
      if (symbol.sourceLanguage === ESourceLanguage.Cnx) {
        return Program.siteIn(bound, sourceFile, symbol);
      }
      return settled.fileFacts.seesForeignSymbol(sourceFile, symbol)
        ? BindingSite.ofSymbol(symbol)
        : undefined;
    };
    const knownEnums = Program.deriveKnownEnums(symbolsByFile);
    const externalStructFields =
      Program.deriveExternalStructFields(headerStructFields);
    const sourceFiles = files.map((file) => file.sourceFile);
    // Derived from the SETTLED symbols, and from every file at once. Detection
    // used to run over whatever an accumulator held when it was asked, which is
    // why it could not live here: the cnx half was inserted after this point.
    // Flattened in file-declaration order so the report order is unchanged.
    const typesByFile = Program.deriveTypesByFile(symbolsByFile, foreign);
    const visibleByFile = Program.deriveVisibleSymbols(
      symbolsByFile,
      visibility,
      scopeParts,
    );
    const passByValueParams = Program.deriveScalarParams(
      symbolsByFile,
      knownEnums,
      true,
    );
    // Of the settled symbols: how a callback typedef takes a parameter is
    // read against the parameter's own type (#1609). After the binding and
    // by-value facts: which function a use names is the binder's answer
    // (#1601), and a wired function's C signature is settled here (#2886).
    const callbacks = CallbackCompatibility.derive(
      files.map((file) => ({
        ...file,
        symbols: symbolsByFile.get(file.sourceFile) ?? [],
      })),
      symbolTableFor,
      { bindValue, memberOf },
      callbackTypesByFile,
      {
        cppMode: inputs.cppMode,
        symbolsFor: (sourceFile) => visibleByFile.get(sourceFile),
        passByValueParams,
        knownEnums,
      },
    );
    // Settled once, with the files, so every pass reads one answer.
    const target = settled.target;
    const conflicts = ConflictDetector.detect(
      registry,
      [...symbolsByFile.values()].flat(),
      foreign.c,
      foreign.cpp,
    );

    // The query surface. Every collection above stays in this closure and is
    // reachable only through the functions below, which is what makes
    // `IProgram` impossible to bypass rather than merely discouraging it.
    // 1.4 publishes what it resolved into the table 1.3 declared the headers
    // into, so the table a later pass reads is this artifact's (#1991).
    for (const resolved of symbolsByFile.values()) {
      symbolTable.addTSymbols(resolved);
    }

    // What each file makes public, decided on its first use and read by every
    // later pass that asks
    const exportsByFile = new Map<string, IFileExports>();
    // One scope-type lookup per file, built on its first use (#2360 review)
    const scopeTypesByFile = new Map<
      string,
      (scopePath: string, name: string) => TSymbol | undefined
    >();
    return Object.freeze({
      isScopeTypeVisibleFrom,
      partsOfScope: (scopePath: string): IScopeParts | undefined =>
        scopeParts.get(scopePath),
      earlierPartFilesOf: (sourceFile: string): readonly string[] =>
        earlierPartFiles.get(sourceFile) ?? [],
      laterPartFilesOf: (sourceFile: string): readonly string[] =>
        laterPartFiles.get(sourceFile) ?? [],
      callAt: (sourceFile: string, at: TPosition): ICallSite | null =>
        calls.sites.get(sourceFile)?.get(CallGraph.key(at)) ?? null,
      symbolTable: (): IResolvedSymbols => symbolTable,
      symbolTableFor,
      headerReadingIn: (
        sourceFile: string,
        name: string,
        knownForeign: boolean,
      ) => settled.readHeaderTypeIn(sourceFile)(name, knownForeign),
      symbolByCName: (cName: string): TSymbol | undefined =>
        symbolsByCName.get(cName)?.[0],
      memberOf,
      qualifiedTypeName: (sourceFile: string, written: string): string =>
        fileFacts.qualifiedTypeName(sourceFile, written),
      isCallbackType: (sourceFile: string, cName: string): boolean =>
        callbackTypesByFile.get(sourceFile)?.has(cName) ?? false,
      scopeTypeOf: (
        sourceFile: string,
        scopePath: string,
        name: string,
      ): TSymbol | undefined => {
        let inFile = scopeTypesByFile.get(sourceFile);
        if (inFile === undefined) {
          inFile = Program.scopeTypeIn(
            symbolsByIdentity,
            bound,
            isScopeTypeVisibleFrom,
            sourceFile,
          );
          scopeTypesByFile.set(sourceFile, inFile);
        }
        return inFile(scopePath, name);
      },
      typeNotUsableAt: (
        sourceFile: string,
        type: TSymbol,
        at: TPosition,
      ): TTypeNotUsable | null =>
        Program.typeNotUsableAt(
          { framesByFile, scopeParts, symbolsByFile, structHolds },
          type,
          sourceFile,
          at,
        ),
      structRankOf: (cName: string): number | undefined =>
        structHolds.rankByCName.get(cName),
      scopeVariableRankOf: (cName: string): number | undefined =>
        variableNeeds.rankByCName.get(cName),
      declaredFromItselfAt: (
        sourceFile: string,
        at: TPosition,
      ): ReadonlyArray<string> | null =>
        variableNeeds.cycles.get(sourceFile)?.get(VariableNeeds.key(at)) ??
        null,
      symbolsInFile: (sourceFile: string): ReadonlyArray<TSymbol> =>
        symbolsByFile.get(sourceFile) ?? [],
      exportsOf: (sourceFile: string): IFileExports => {
        let exports = exportsByFile.get(sourceFile);
        if (exports === undefined) {
          // A file 1.4 never settled is not one that exports nothing: read
          // that way, ADR-010 would report its include as E0520.
          const symbols = symbolsByFile.get(sourceFile);
          invariant(
            symbols !== undefined,
            `1.4 Resolve settled every file a later pass asks what it exports (missing ${sourceFile})`,
          );
          exports = FileExports.of(
            symbols,
            visibility.cnxIncludesByFile.get(sourceFile) ?? [],
          );
          exportsByFile.set(sourceFile, exports);
        }
        return exports;
      },
      sourceFiles: (): ReadonlyArray<string> => sourceFiles,
      knownEnums: (): ReadonlySet<string> => knownEnums,
      externalStructFields: (): ReadonlyMap<string, ReadonlySet<string>> =>
        externalStructFields,
      // A bound name's value is its binding's alone: the walk asks no file
      // and reports no position, so neither is given
      constantOf: (binding: TValueBinding): IFoldedConstant | null =>
        Program.foldedOf(
          ConstantNames.ofBinding(
            binding,
            "",
            NO_POSITION,
            Program.nameFacts(bound, null, constants, {
              settledLocal: SETTLED,
              files: fileFacts,
            }),
          ),
        ),
      settledConstOf: (cName: string): TSettledConst | null =>
        constants.consts.get(cName) ?? null,
      conflicts: (): ReadonlyArray<IConflict> => conflicts,
      typesDeclaredIn: (sourceFile: string): ReadonlySet<string> =>
        typesByFile.get(sourceFile) ?? EMPTY_NAMES,
      isOpaqueType: (typeName: string): boolean => opaqueTypes.has(typeName),
      opaqueTypes: (): ReadonlySet<string> => opaqueTypes,
      headerMacro: (sourceFile: string, name: string): THeaderMacro | null =>
        foreign.macros.get(sourceFile)?.get(name) ?? null,
      seesHeaderMacro: settled.fileFacts.seesHeaderMacro,
      macroArgumentCount: (
        sourceFile: string,
        name: string,
      ): TMacroArgumentCount => {
        const macros = foreign.visibleMacros.get(sourceFile);
        return macros?.has(name) === true
          ? ExpandedCount.ofArgument(name, macros)
          : "one";
      },
      macroArgumentUse: (
        sourceFile: string,
        name: string,
        argument: number,
      ): TMacroArgumentUse | null =>
        MacroArgumentUse.of(
          name,
          argument,
          foreign.visibleMacros.get(sourceFile) ?? new Map(),
        ),
      // A macro of a compile that could not be read may stand in any list
      macroSplitsList: (list: string): boolean =>
        foreign.macrosUnread.size > 0 || splitsList(list),
      seesSymbol: (sourceFile: string, symbol: TAnySymbol): boolean =>
        visibleSiteOf(sourceFile, symbol) !== undefined,
      visibleSiteOf: (
        sourceFile: string,
        symbol: TAnySymbol,
      ): ISourceSite | undefined => visibleSiteOf(sourceFile, symbol),
      hidesHeaderName: settled.fileFacts.hidesHeaderName,
      headerMacrosUnread: (sourceFile: string): boolean =>
        foreign.macrosUnread.has(sourceFile),
      headerIntegerType: (name: string): string | null =>
        foreign.integerTypes.get(name) ?? null,
      functionParamLists: (): ReadonlyMap<string, ReadonlyArray<string>> =>
        functionParamLists,
      codeGenSymbolsFor: (sourceFile: string): ICodeGenSymbols | undefined =>
        visibleByFile.get(sourceFile),
      passByValueParams: (): ReadonlyMap<string, ReadonlySet<string>> =>
        passByValueParams,
      callbackCompatibleFunctions: (): ReadonlyMap<string, ICallbackWiring> =>
        callbacks.wirings,
      callbackFunctions: (): ReadonlySet<string> => callbacks.used,
      nominalCallbackTypes: (): ReadonlySet<string> => nominalCallbackTypes,
      lexicalFrameAt: (sourceFile: string, at: TPosition): ILexicalFrame => {
        const root = framesByFile.get(sourceFile);
        invariant(root, `${sourceFile} is a file of this program`);
        return LexicalFrames.frameAt(root, at);
      },
      overflowBoundsAt: (
        sourceFile: string,
        at: TPosition,
      ): IOverflowBounds | null =>
        overflowBoundsByFile.get(sourceFile)?.get(Program.declarationKey(at)) ??
        null,
      lexicalDeclarationAt: (
        sourceFile: string,
        name: string,
        at: TPosition,
      ): ILocalDeclaration | null => {
        const root = framesByFile.get(sourceFile);
        invariant(root, `${sourceFile} is a file of this program`);
        return LexicalFrames.declarationAt(root, name, at);
      },
      bindValue,
      declarationOf: (
        sourceFile: string,
        name: string,
        declarator: TPosition,
      ): TValueBinding | null =>
        Program.declarationOf(bound, sourceFile, name, declarator),
      mayBeHeaderName: (
        sourceFile: string,
        root: TChainRoot,
        name: string,
        at: TPosition,
      ): boolean =>
        Program.mayBeHeaderName(bound, fileFacts, sourceFile, root, name, at),
      constantValueOf: (
        sourceFile: string,
        name: Extract<TConstExpr, { kind: "name" }>,
      ): TConstResult =>
        ConstantNames.valueOf(
          name,
          Program.nameFacts(bound, sourceFile, constants, {
            settledLocal: SETTLED,
            files: fileFacts,
          }),
        ),
      constantTargetOf: (
        sourceFile: string,
        name: Extract<TConstExpr, { kind: "name" }>,
      ): IConstTarget | null =>
        ConstantNames.target(
          name,
          Program.nameFacts(bound, sourceFile, constants, {
            settledLocal: SETTLED,
            files: fileFacts,
          }),
        ),
      cTypeNameAt: (
        sourceFile: string,
        typeName: string,
        at: ISourcePosition,
      ): string =>
        ConstantNames.cTypeName(
          typeName,
          at,
          Program.nameFacts(bound, sourceFile, constants, {
            settledLocal: SETTLED,
            files: fileFacts,
          }),
        ),
      isTypeNameAt: (
        sourceFile: string,
        typeName: string,
        at: ISourcePosition,
      ): boolean =>
        ConstantNames.isTypeName(
          typeName,
          at,
          Program.nameFacts(bound, sourceFile, constants, {
            settledLocal: SETTLED,
            files: fileFacts,
          }),
        ),
      enumMemberValues: (enumCName: string): ReadonlyArray<TEnumMemberValue> =>
        constants.enums.get(enumCName) ?? [],
      enumBits: (enumCName: string): number | null =>
        settled.enumBits.get(enumCName) ?? null,
      target: (): TRunTarget => {
        invariant(
          target,
          "a program built without target inputs has no target",
        );
        return target;
      },
      // #1428: 1.1's answer, carried and never defaulted
      cppMode: (): boolean => inputs.cppMode,
      scope: (path: string): IScopeSymbol | null =>
        registry?.getScope(path) ?? null,
      // Delegated like every sibling in this literal, rather than re-spelling
      // the body: `SymbolRegistry.scopePathOf` already falls back to the bare
      // name on a miss, and its own doc names this as the same decision. The
      // two spellings are the two arms `FunctionCallAnalyzer.scopePathOf`
      // selects between, so it could not have noticed them diverging.
      scopePathOf: (name: string): string =>
        registry?.scopePathOf(name) ?? name,
      resolveFunction: (
        sourceFile: string,
        name: string,
        fromScopePath: string,
      ): IFunctionSymbol | null =>
        Program.visibleFunctionFrom(bound, sourceFile, name, fromScopePath),
    });
  }

  /**
   * Every file's symbols as 1.4 settles them, with the facts the settling
   * derived, which `build` assembles its query surface from.
   *
   * #2036: also the whole of 1.4 that a caller with no run needs.
   * `lib/parseWithSymbols` has one file and no mode or target, so it cannot
   * build a program, and it settled 1.3's symbols itself: the type names and
   * nothing else, so a const-sized array kept 1.3's placeholder `0` and no
   * parameter received its emitted name. Nothing here reads the run's mode;
   * the symbol table and target only size a header's struct (#2076), which a
   * caller without them has none of, so it settles exactly as a run does.
   *
   * @param files one `IFileSymbols` per file, in declaration order
   * @param symbolTableFor the headers' table as each file reads it: the
   *   build's own views, so the program and its settle share one per file
   */
  static settleFiles(
    files: ReadonlyArray<IFileSymbols>,
    inputs: TSettleInputs,
    symbolTableFor = Program.fileViews(
      inputs.symbolTable ?? new SymbolTable(),
      inputs.headerPathsByFile,
      (inputs.foreign ?? NO_FOREIGN).memberMacros,
    ),
  ): ISettledFiles {
    const foreign = inputs.foreign ?? NO_FOREIGN;
    const visibility = inputs.visibility ?? NO_VISIBILITY;

    // Each derivation is its own step, in dependency order: the scope types
    // each file can see settle the types, settled types yield const values,
    // const values resolve dimensions, and the finished symbols answer
    // everything else. Written inline this read as one function with six
    // nested loops, which is both hard to follow and hard to change one part of.
    // Each file's include closure, derived once: the scope types it can see
    // and the declarations it can bind are both read from it
    const visibleFiles = Program.visibleFiles(files, visibility);
    // ADR-016: where each scope's parts are, decided once for every reader
    const scopeParts = ScopeParts.derive(files, visibility.reachOrder);
    const sight: TSight = { visibleFiles, scopeParts };
    const isScopeTypeVisibleFrom = Program.scopeTypeVisibility(
      files,
      visibleFiles,
      scopeParts,
    );
    const visibleKind = Program.visibleKind(files, sight);
    const isFunctionVisibleFrom = (sourceFile: string, cName: string) =>
      visibleKind(sourceFile, cName) === "function";
    // #1984: each name the settle below types as a callback, per file -- the
    // stored answer 2.2 reads, so no later pass asks the visibility again
    const callbackTypesByFile = new Map<string, Set<string>>();
    const settlesAsCallback = (sourceFile: string, cName: string): boolean => {
      if (!isFunctionVisibleFrom(sourceFile, cName)) return false;
      let inFile = callbackTypesByFile.get(sourceFile);
      if (inFile === undefined) {
        inFile = new Set();
        callbackTypesByFile.set(sourceFile, inFile);
      }
      inFile.add(cName);
      return true;
    };
    // Opacity is a fact of the headers alone, so it is ready before the settle,
    // which stamps each opaque parameter with it (#1722).
    const opaqueTypes = Program.deriveOpaqueTypes(foreign);
    const target = inputs.target ?? null;
    const headers = inputs.symbolTable ?? null;
    // #2116: each file's written `Scope.T` / `Ns.T`, as 1.3 spelled it for
    // that file -- kept per file, so two files' spellings never meet
    const qualifiedTypeNames = new Map(
      files.map((file) => [file.sourceFile, file.qualifiedTypeNames]),
    );
    const headerPathsByFile =
      inputs.headerPathsByFile ?? new Map<string, ReadonlySet<string>>();
    const seesHeaderMacro = (sourceFile: string, name: string): boolean =>
      foreign.visibleMacros.get(sourceFile)?.has(name) ?? false;
    const seesForeignSymbol = (
      sourceFile: string,
      symbol: IForeignOrigin,
    ): boolean =>
      headerPathsByFile.get(sourceFile)?.has(symbol.sourceFile) ?? false;
    const hidesHeaderName = (sourceFile: string, name: string): boolean => {
      if (seesHeaderMacro(sourceFile, name)) return false;
      const declared = (headers?.getOverloadsByCName(name) ?? []).filter(
        (symbol) => symbol.sourceLanguage !== ESourceLanguage.Cnx,
      );
      if (declared.some((symbol) => seesForeignSymbol(sourceFile, symbol))) {
        return false;
      }
      return declared.length > 0 || foreign.macroNames.has(name);
    };
    // #1175: what a constant name's facts read of the files, beside the binder
    // #2531: each file reads a header's type in its own headers, once: one
    // reader per file, so every declaration naming the type shares a reading
    const readHeaderTypeIn = Program.perFile(
      (sourceFile): THeaderTypeReader =>
        HeaderTypeReadings.readerFor(
          symbolTableFor(sourceFile),
          (cName) => CNX_TYPE_KINDS.has(visibleKind(sourceFile, cName) ?? ""),
          ResolvedTarget.of(target),
        ),
    );
    const fileFacts: IFileConstantFacts = {
      isScopeTypeVisibleFrom,
      qualifiedTypeName: (sourceFile, written) =>
        QualifiedTypeNames.read(
          qualifiedTypeNames.get(sourceFile) ?? EMPTY_SPELLINGS,
          written,
        ),
      includesForeignHeader: (sourceFile) =>
        (inputs.filesIncludingForeignHeaders ?? EMPTY_NAMES).has(sourceFile),
      seesHeaderMacro,
      seesForeignSymbol,
      hidesHeaderName,
      headerReading: (sourceFile, name, knownForeign) =>
        readHeaderTypeIn(sourceFile)(name, knownForeign),
      headerNeedsStructKeyword: (sourceFile, structName) =>
        headers !== null &&
        symbolTableFor(sourceFile).checkNeedsStructKeyword(structName),
      headerTypeHead: (name) =>
        headers === null
          ? null
          : TypeHead.header(name, headers, ResolvedTarget.of(target)),
    };
    const settledByFile = Program.settleEveryFile(
      files,
      sight,
      isScopeTypeVisibleFrom,
      opaqueTypes,
      settlesAsCallback,
      readHeaderTypeIn,
    );
    const foreignNames = new Set([
      ...foreign.c.map((symbol) => symbol.name),
      ...foreign.cpp.map((symbol) => symbol.name),
    ]);
    const foreignNamesByFile = Program.foreignNamesByFile(
      foreign,
      headerPathsByFile,
    );
    const foreignValues = Program.foreignValues(foreign);
    // What a spelling means while the consts fold: the declarations as 1.3
    // recorded them, bound in the same order every later pass binds in.
    const declared: IBindingFacts = {
      framesByFile: new Map(
        files.map((file) => [file.sourceFile, file.lexicalScopes]),
      ),
      symbolsByCName: Program.indexByCName(settledByFile),
      symbolsByIdentity: Program.indexByIdentity(settledByFile),
      foreignNames,
      foreignNamesByFile,
      foreignValues,
      visibleFiles,
      scopeParts,
    };
    const values = Program.settleValues(settledByFile, declared, fileFacts);
    const constants = values.constants;
    // What a spelling means once every array is sized: a local sized by a
    // global's property (`u8[table.type_element_count]`) measures the settled global
    // (#1863 review: the frames read 1.3's unsized one)
    const dimensioned: IBindingFacts = {
      ...declared,
      symbolsByCName: Program.indexByCName(values.symbolsByFile),
      symbolsByIdentity: Program.indexByIdentity(values.symbolsByFile),
    };
    // #1668: each file's lexical frames, settled against the scope types THAT
    // file can see (#1724) and the program's consts, then frozen with it.
    const settledLocals = new Map<ILocalDeclaration, ILocalDeclaration>();
    const framesByFile = new Map(
      files.map((file) => [
        file.sourceFile,
        LexicalFrames.settle(
          file.lexicalScopes,
          Program.scopeTypeCNameIn(
            Program.scopeTypeIn(
              declared.symbolsByIdentity,
              sight,
              isScopeTypeVisibleFrom,
              file.sourceFile,
            ),
          ),
          (name, settled) =>
            ConstantNames.valueOf(
              name,
              Program.nameFacts(dimensioned, file.sourceFile, constants, {
                settledLocal: settled,
                files: fileFacts,
              }),
            ),
          (typeName, at) =>
            ConstantNames.cTypeName(
              typeName,
              at,
              Program.nameFacts(dimensioned, file.sourceFile, constants, {
                settledLocal: SETTLED,
                files: fileFacts,
              }),
            ),
          (typeName, at) =>
            ConstantNames.isTypeName(
              typeName,
              at,
              Program.nameFacts(dimensioned, file.sourceFile, constants, {
                settledLocal: SETTLED,
                files: fileFacts,
              }),
            ),
          // ADR-057: a file-scope name the file's own C translation unit
          // declares -- a cnx symbol in its include closure, or a name a
          // header of a file in that closure declares. A global only an
          // includer declares hides nothing here, so a helper's parameter
          // keeps its name whoever includes it
          (cName) =>
            Program.declaredInUnitOf(dimensioned, file.sourceFile, cName),
          (cName) => settlesAsCallback(file.sourceFile, cName),
          readHeaderTypeIn(file.sourceFile),
          settledLocals,
        ),
      ]),
    );
    // A parameter sized by an earlier one (`u8[a.type_element_count] b`) is the
    // frame's to settle: the header writes the same answer the .c does
    const targetWidths = RegisterLayout.widthsOf(target);
    const enumBits = RegisterInstances.enumBits(
      values.symbolsByFile,
      targetWidths,
    );
    const symbolsByFile = RegisterInstances.bind(
      Program.withSettledParameters(
        values.symbolsByFile,
        dimensioned,
        constants,
        fileFacts,
        (declaration) => settledLocals.get(declaration),
        framesByFile,
      ),
      (sourceFile) =>
        Program.environment(
          Program.nameFacts(dimensioned, sourceFile, constants, {
            settledLocal: SETTLED,
            files: fileFacts,
          }),
        ),
      targetWidths,
      enumBits,
    );
    // ADR-044: each cast's bounds, settled where the cast stands. A
    // declaration's settled with its symbol or its frame, above.
    const castBoundsByFile = new Map(
      files.map((file) => {
        const env = Program.environment(
          Program.nameFacts(dimensioned, file.sourceFile, constants, {
            settledLocal: (declaration) => settledLocals.get(declaration),
            files: fileFacts,
          }),
        );
        return [
          file.sourceFile,
          file.castBounds.map((bounds) => OverflowBounds.settled(bounds, env)),
        ];
      }),
    );
    return {
      symbolsByFile,
      framesByFile,
      castBoundsByFile,
      constants,
      enumBits,
      isScopeTypeVisibleFrom,
      fileFacts,
      opaqueTypes,
      visibleFiles,
      scopeParts,
      foreignNames,
      foreignNamesByFile,
      foreignValues,
      foreign,
      visibility,
      target,
      callbackTypesByFile,
      readHeaderTypeIn,
    };
  }

  /**
   * The type names each file declares — struct, type, enum and class.
   *
   * "Which header declares this type" asked the other way round, because that
   * is the direction the fact is authored in: a symbol knows its `sourceFile`,
   * so grouping by file is a read of the symbols, while the inverse would have
   * to pick a winner among headers and that choice belongs to whoever holds the
   * include order (#1511).
   *
   * Every language, in the order a per-file lookup used to return them —
   * cnx, then C, then C++ — so a name declared in two of them keeps the same
   * precedence it had.
   */
  private static deriveTypesByFile(
    symbolsByFile: ReadonlyMap<string, ReadonlyArray<TSymbol>>,
    foreign: IForeignSymbols,
  ): Map<string, Set<string>> {
    const typesByFile = new Map<string, Set<string>>();

    const record = (sourceFile: string, kind: string, name: string): void => {
      if (
        kind !== "struct" &&
        kind !== "type" &&
        kind !== "enum" &&
        kind !== "class"
      ) {
        return;
      }
      const existing = typesByFile.get(sourceFile);
      if (existing) {
        existing.add(name);
      } else {
        typesByFile.set(sourceFile, new Set([name]));
      }
    };

    // A cnx type by the C name a generated signature names it with --
    // `Lib__Point`, not `Point`. By its bare name, no header was found to
    // declare what the signature says, so the type was forward-declared after
    // the include that defines it, and a scope's `Data` answered for a C
    // typedef `Data` in another header.
    for (const symbols of symbolsByFile.values()) {
      for (const symbol of symbols) {
        record(symbol.sourceFile, symbol.kind, symbol.fullyQualifiedCName);
      }
    }
    for (const symbol of foreign.c) {
      record(symbol.sourceFile, symbol.kind, symbol.name);
    }
    for (const symbol of foreign.cpp) {
      record(symbol.sourceFile, symbol.kind, symbol.name);
    }

    return typesByFile;
  }

  /**
   * The typedefs that are TRULY opaque.
   *
   * A header may forward-declare `struct _widget_t` and typedef it, then define
   * the struct later -- in the same header or another one this program includes.
   * The typedef is opaque only if no such body ever arrived, so this is a
   * whole-program question and the raw "declared against a forward declaration"
   * set is not the answer.
   *
   * Resolved once here rather than at each query, which is what makes it a fact
   * of the artifact: the previous form recomputed it from a table that was still
   * being filled, so the same name could answer differently depending on when it
   * was asked (#948, #958, #1511).
   */
  private static deriveOpaqueTypes(
    foreign: IForeignSymbols,
  ): ReadonlySet<string> {
    return OpaqueTypeResolution.resolveAll(
      foreign.opaqueTypedefs,
      foreign.typedefToTag,
      foreign.structTagsWithBodies,
    );
  }

  /**
   * What each file may SEE: its own declarations plus its include closure's.
   *
   * Composed for every file at once, which is the point. It used to run per file
   * while that file was being rendered, over a map the publish loop was still
   * filling -- and the collector silently skips a file it has not reached yet,
   * so the answer depended on position in the run. #1301 is that bug: a cyclic
   * include graph made the order arbitrary, and the fix was to compute it later
   * still. Here there is no later: the whole program is in hand.
   *
   * The per-file views are built here rather than taken as an argument because
   * they must come from the SETTLED symbols. Handing over Declare's provisional
   * ones would put unsettled type names into the view codegen reads.
   */
  private static deriveVisibleSymbols(
    symbolsByFile: ReadonlyMap<string, ReadonlyArray<TSymbol>>,
    visibility: IVisibilityInput,
    scopeParts: ReadonlyMap<string, IScopeParts>,
  ): Map<string, ICodeGenSymbols> {
    const ownView = new Map<string, ICodeGenSymbols>();
    for (const [sourceFile, symbols] of symbolsByFile) {
      ownView.set(sourceFile, TSymbolInfoAdapter.convert(symbols));
    }

    const visible = new Map<string, ICodeGenSymbols>();
    for (const [sourceFile, own] of ownView) {
      // #1435: one closure, over the graph discovery resolved. How the file
      // arrived -- from disk or as a standalone run's text -- used to pick
      // between two walks that each re-derived that graph, and disagreed with
      // discovery and with each other.
      const closure = TransitiveEnumCollector.collect(
        sourceFile,
        visibility.cnxIncludesByFile,
        ownView,
      );
      const sources = [
        ...closure.sources,
        ...Program.otherPartViews(
          sourceFile,
          new Set(closure.paths),
          symbolsByFile,
          scopeParts,
        ),
      ];
      visible.set(
        sourceFile,
        sources.length > 0
          ? VisibleSymbols.mergeExternalSymbols(own, sources)
          : own,
      );
    }
    return visible;
  }

  /**
   * ADR-016: for a file that declares a part of a scope, the members the
   * scope's other parts show it (`ScopeParts.filesShowing`), where no include
   * reaches their file. The file sees those members and nothing else of that
   * file.
   */
  private static otherPartViews(
    sourceFile: string,
    included: ReadonlySet<string>,
    symbolsByFile: ReadonlyMap<string, ReadonlyArray<TSymbol>>,
    scopeParts: ReadonlyMap<string, IScopeParts>,
  ): ICodeGenSymbols[] {
    const views: ICodeGenSymbols[] = [];
    for (const [scopePath, parts] of scopeParts) {
      for (const file of parts.files) {
        if (file === sourceFile || included.has(file)) continue;
        const members = (symbolsByFile.get(file) ?? []).filter(
          (symbol) =>
            symbol.scopePath === scopePath &&
            ScopeParts.filesShowing(scopeParts, scopePath, sourceFile).includes(
              file,
            ),
        );
        if (members.length > 0) views.push(TSymbolInfoAdapter.convert(members));
      }
    }
    return views;
  }

  /**
   * Which parameters of each function are scalars that are read-only, which
   * ADR-006 passes by value, or `mut`, which it passes by pointer (ADR-071
   * Q6): `isReadOnly` says which. The declaration decides it, so it is settled
   * once here, and a call from another file reads the same answer.
   *
   * Keyed by transpiled C name, the identity the symbol already carries
   * (#1139).
   */
  private static deriveScalarParams(
    symbolsByFile: ReadonlyMap<string, ReadonlyArray<TSymbol>>,
    knownEnums: ReadonlySet<string>,
    isReadOnly: boolean,
  ): ReadonlyMap<string, ReadonlySet<string>> {
    const byFunction = new Map<string, ReadonlySet<string>>();
    for (const symbols of symbolsByFile.values()) {
      for (const symbol of symbols) {
        if (!SymbolGuards.isFunction(symbol)) continue;
        byFunction.set(
          symbol.fullyQualifiedCName,
          Program.scalarParameters(symbol.parameters, knownEnums, isReadOnly),
        );
      }
    }
    return byFunction;
  }

  /**
   * The scalar parameters of one function that are read-only (ADR-006 passes
   * them by value) or `mut` (ADR-071 Q6 passes them by pointer).
   *
   * Split from the walk above rather than nested inside it: three levels of loop
   * put `deriveScalarParams` over SonarCloud's cognitive-complexity limit, and
   * the per-parameter rule is the part worth reading on its own.
   */
  private static scalarParameters(
    parameters: ReadonlyArray<IParameterInfo>,
    knownEnums: ReadonlySet<string>,
    isReadOnly: boolean,
  ): ReadonlySet<string> {
    const eligible = new Set<string>();
    for (const parameter of parameters) {
      const typeName = TypeResolver.getTypeName(parameter.type);
      // An array parameter decays to a pointer whatever its element type, so
      // ADR-006 never applies to one. ADR-071 Q6: every other scalar -- an
      // integer, a float, an enum, an `ISR` -- goes by value when read-only
      // and by pointer when `mut`, so the callee's write reaches the caller.
      // The declaration decides, not what the body does.
      const isEligible =
        !parameter.isArray &&
        (SMALL_PRIMITIVES.has(typeName) ||
          BY_VALUE_SCALARS.has(typeName) ||
          knownEnums.has(typeName)) &&
        parameter.isConst === isReadOnly;
      if (isEligible) {
        eligible.add(parameter.name);
      }
    }
    return eligible;
  }

  /**
   * Each file's include closure -- the files whose declarations it can see,
   * itself among them -- over the graph discovery resolved (#1435), derived
   * once. The scope-type visibility and the binder both read it (#1760
   * second review: the binder read the run-wide index instead).
   */
  private static visibleFiles(
    files: ReadonlyArray<IFileSymbols>,
    visibility: IVisibilityInput,
  ): Map<string, ReadonlySet<string>> {
    return new Map(
      files.map((file) => [
        file.sourceFile,
        new Set([
          file.sourceFile,
          ...TransitiveEnumCollector.collect(
            file.sourceFile,
            visibility.cnxIncludesByFile,
            NO_VIEWS,
          ).paths,
        ]),
      ]),
    );
  }

  /**
   * ADR-057: the scope types each file can SEE -- the ones it declares, and the
   * ones every file in its include closure declares.
   *
   * Combined from per-file answers rather than collected by a pass of its own:
   * Declare authored each file's set, and nothing may recompute a fact an
   * earlier pass owns. The closure is the one `deriveVisibleSymbols` takes, over
   * the graph discovery resolved (#1435). Only its `paths` are read, because the
   * views it can also join do not exist until these types are settled.
   *
   * #1724: this was the union over EVERY file in the run, so a bare `Config` in
   * a reopened scope settled to `Motor__Config` from a sibling the file never
   * includes, over the C typedef it could see -- and codegen, asking a run-wide
   * table, agreed. The returned predicate is now the one answer both read.
   */
  private static scopeTypeVisibility(
    files: ReadonlyArray<IFileSymbols>,
    visibleFiles: ReadonlyMap<string, ReadonlySet<string>>,
    scopeParts: ReadonlyMap<string, IScopeParts>,
  ): (sourceFile: string, qualifiedName: string) => boolean {
    const declaredBy = new Map(
      files.map((file) => [file.sourceFile, file.declaredScopeTypes]),
    );
    // ADR-016: the scope types each file's part of a scope declares. A file
    // that declares another part of the scope sees those of every part
    // (`ScopeParts.filesShowing`).
    const declaredInParts: TSymbol[] = files.flatMap((file) =>
      file.symbols.filter(
        (symbol) =>
          scopeParts.has(symbol.scopePath) &&
          // 1.3 stored the name the set is keyed by (#2116): read it
          file.declaredScopeTypes.has(symbol.fullyQualifiedCName),
      ),
    );
    const visibleBy = new Map<string, ReadonlySet<string>>();
    for (const file of files) {
      const visible = new Set(file.declaredScopeTypes);
      for (const included of visibleFiles.get(file.sourceFile) ?? []) {
        for (const scopeType of declaredBy.get(included) ?? EMPTY_NAMES) {
          visible.add(scopeType);
        }
      }
      for (const symbol of declaredInParts) {
        const showing = ScopeParts.filesShowing(
          scopeParts,
          symbol.scopePath,
          file.sourceFile,
        );
        if (showing.includes(symbol.sourceFile)) {
          visible.add(symbol.fullyQualifiedCName);
        }
      }
      visibleBy.set(file.sourceFile, visible);
    }
    return (sourceFile: string, qualifiedName: string): boolean =>
      visibleBy.get(sourceFile)?.has(qualifiedName) ?? false;
  }

  /**
   * The kind of cnx symbol a C name is, where a file can see it. A function
   * there makes that name, written as a type, a callback (ADR-029, #1984); a
   * struct, enum, bitmap or register makes it cnx's type and no header's
   * (#2531). Seen the way the binder sees a declaration (`visibleIn`),
   * since a type crosses the include boundary on the same terms as its
   * declaration.
   */
  private static visibleKind(
    files: ReadonlyArray<IFileSymbols>,
    sight: TSight,
  ): (sourceFile: string, cName: string) => TSymbol["kind"] | undefined {
    const declaredByCName = Program.indexByCName(
      new Map(files.map((file) => [file.sourceFile, file.symbols])),
    );
    return (sourceFile, cName) =>
      Program.visibleIn(declaredByCName, sight, sourceFile, cName)?.kind;
  }

  /**
   * Settle every file's deferred types, and refuse to hand back a `Program`
   * that still holds one.
   *
   * Each file against what IT can see, which is why the predicate takes the
   * file: a bare name means different things in two files of one run (#1724).
   *
   * The pass's own negative control, checked per file so the message can name
   * one. `TypeResolver.getTypeName` throws on a deferred type, so an escapee
   * would otherwise surface somewhere in codegen with nothing to say about
   * which pass dropped it.
   */
  private static settleEveryFile(
    files: ReadonlyArray<IFileSymbols>,
    sight: TSight,
    isScopeTypeVisibleFrom: (
      sourceFile: string,
      qualifiedName: string,
    ) => boolean,
    opaqueTypes: ReadonlySet<string>,
    isFunctionVisibleFrom: (sourceFile: string, cName: string) => boolean,
    readHeaderTypeIn: (sourceFile: string) => THeaderTypeReader,
  ): Map<string, ReadonlyArray<TSymbol>> {
    const settledByFile = new Map<string, ReadonlyArray<TSymbol>>();
    const declaredByIdentity = Program.indexByIdentity(
      new Map(files.map((file) => [file.sourceFile, file.symbols])),
    );
    for (const file of files) {
      settledByFile.set(
        file.sourceFile,
        DeferredTypes.settle(
          file.symbols,
          Program.scopeTypeCNameIn(
            Program.scopeTypeIn(
              declaredByIdentity,
              sight,
              isScopeTypeVisibleFrom,
              file.sourceFile,
            ),
          ),
          (typeName) => opaqueTypes.has(typeName),
          (cName) => isFunctionVisibleFrom(file.sourceFile, cName),
          readHeaderTypeIn(file.sourceFile),
        ),
      );
    }

    // Checked only once EVERY file is settled, not inside the loop above.
    // A scope spanned across files (#1333, #1334) is a single object holding
    // every contributing file's member functions, so a mid-loop check reports a
    // sibling's not-yet-settled function as this file's escapee -- which is what
    // it did: the two spanned fixtures failed here naming the file that was
    // already correct. Per-file granularity survives in the message, which is
    // all it was ever for.
    for (const [sourceFile, settled] of settledByFile) {
      invariant(
        !DeferredTypes.hasUnsettled(settled),
        `1.4 Resolve settles every deferred type, ${sourceFile}'s included`,
      );
    }

    return settledByFile;
  }

  /**
   * Every file-scope and scope const's integer value, and every cnx
   * enum's member values, by C name, settled once for the whole program
   * (#1175, #1669).
   *
   * Consts and enums settle in ONE worklist because each may name the other:
   * `const u32 N <- (u32)EColor.COUNT` and `A <- N + 1`. A value folds with the
   * one evaluator, and each name in it means what the binder says it means
   * where it is written: the scope's own member, then a file-scope global
   * (ADR-057). Neither declaration order nor file order decides whether
   * `const B <- A * 2` has a value (#1668, C11).
   *
   * #1664 review: the fold used to look names up in a map of the consts that
   * had folded SO FAR. A scope's `N` that did not fold, or had not folded
   * yet, was absent from it, so the file-scope `N` answered in its place --
   * the value the binder, and the emitted `S__N`, never use. Bound by
   * declaration instead, an unfolded `N` leaves everything built on it
   * unfolded until `N` folds.
   *
   * A worklist, not repeated rounds (#1760 second review): an item is tried
   * again only when something it waited on settles. A binding does not depend
   * on the values, so that is the only event that can change its answer. The
   * rounds retried every pending const each time, which is O(n^2) when
   * consts are declared in reverse dependency order: 4000 of them took 6.3s
   * against 1.7s in forward order. An enum whose wait can never end -- it
   * names a const that has no value, or one in a cycle -- settles last, with
   * what it waited on counted as having no value, and wakes what waited on it.
   */
  private static deriveConstants(
    settledByFile: ReadonlyMap<string, ReadonlyArray<TSymbol>>,
    declared: IBindingFacts,
    files: IFileConstantFacts,
  ): ISettledConstants {
    const consts = new Map<string, TSettledConst>();
    const enums = new Map<string, ReadonlyArray<TEnumMemberValue>>();
    const partialEnums = new Map<string, ReadonlyArray<TEnumMemberValue>>();
    const settled: ISettledConstants = { consts, enums, partialEnums };
    const symbols = [...settledByFile.values()].flat();
    const enumSymbols = symbols.filter(
      (symbol): symbol is IEnumSymbol => symbol.kind === "enum",
    );
    const queue: TSymbol[] = [
      ...symbols.filter(Program.hasConstInitializer),
      ...enumSymbols,
    ];
    const waitingOn = new Map<string, TSymbol[]>();
    const wake = (cName: string): void => {
      queue.push(...(waitingOn.get(cName) ?? []));
      waitingOn.delete(cName);
    };
    const settle = (symbol: TSymbol, final: boolean): void => {
      const pending: string[] = [];
      const facts = Program.nameFacts(declared, symbol.sourceFile, settled, {
        settledLocal: SETTLED,
        files,
        pending,
      });
      const cName = symbol.fullyQualifiedCName;
      if (symbol.kind === "variable") {
        const settledConst = ConstantFold.constValue(
          symbol.initialValueExpr!,
          Program.environment(facts),
          symbol.type,
        );
        // A const waiting on another settles when that one does; one with no
        // value for any other reason has settled, and keeps why
        const waits = !Program.hasValue(settledConst) && pending.length > 0;
        if (settledConst !== null && !waits) consts.set(cName, settledConst);
      } else if (symbol.kind === "enum" && !enums.has(cName)) {
        const values = Program.enumValues(symbol, facts);
        if (pending.length > 0 && !final) {
          // Publish the members that settled, so what waits on one of them
          // can go on; the rest settle when what they wait on does
          const before = partialEnums.get(cName);
          partialEnums.set(cName, values);
          Program.wait(waitingOn, pending, symbol);
          if (!Program.sameValues(before, values)) wake(cName);
          return;
        }
        partialEnums.delete(cName);
        enums.set(cName, values);
      }
      if (consts.has(cName) || enums.has(cName)) {
        wake(cName);
      } else {
        Program.wait(waitingOn, pending, symbol);
      }
    };
    for (;;) {
      for (let symbol = queue.pop(); symbol; symbol = queue.pop()) {
        settle(symbol, false);
      }
      const stuck = enumSymbols.find(
        (symbol) => !enums.has(symbol.fullyQualifiedCName),
      );
      if (stuck === undefined) return settled;
      settle(stuck, true);
    }
  }

  /** Whether an enum's published member values are unchanged */
  private static sameValues(
    before: ReadonlyArray<TEnumMemberValue> | undefined,
    after: ReadonlyArray<TEnumMemberValue>,
  ): boolean {
    return (
      before !== undefined &&
      before.every((value, i) => value.kind === after[i].kind)
    );
  }

  private static hasConstInitializer(symbol: TSymbol): boolean {
    return (
      symbol.kind === "variable" &&
      ConstantFold.hasCompileTimeValue(symbol) &&
      symbol.initialValueExpr !== undefined
    );
  }

  private static wait(
    waitingOn: Map<string, TSymbol[]>,
    pending: ReadonlyArray<string>,
    symbol: TSymbol,
  ): void {
    for (const cName of pending) {
      waitingOn.set(cName, [...(waitingOn.get(cName) ?? []), symbol]);
    }
  }

  /**
   * One enum's member values (ADR-017 "Member Values"): each member's value
   * written where the enum is, with the members above it already settled.
   */
  private static enumValues(
    symbol: IEnumSymbol,
    facts: IConstantNameFacts,
  ): TEnumMemberValue[] {
    const members = [...symbol.members.values()];
    const names = members.map((member) => member.name);
    return EnumMemberValues.compute(members, (index, done) =>
      Program.environment({
        ...facts,
        enumMember: (enumCName, member, spelling, at) =>
          enumCName === symbol.fullyQualifiedCName
            ? EnumMemberValues.ownMember(
                names,
                index,
                done,
                member,
                spelling,
                at,
              )
            : facts.enumMember(enumCName, member, spelling, at),
      }),
    );
  }

  /** Each enum rebuilt with its settled member values */
  private static withEnumValues(
    settledByFile: ReadonlyMap<string, ReadonlyArray<TSymbol>>,
    constants: ISettledConstants,
  ): Map<string, ReadonlyArray<TSymbol>> {
    const withValues = new Map<string, ReadonlyArray<TSymbol>>();
    for (const [sourceFile, symbols] of settledByFile) {
      withValues.set(
        sourceFile,
        symbols.map((symbol) => {
          if (symbol.kind !== "enum") return symbol;
          const values = constants.enums.get(symbol.fullyQualifiedCName) ?? [];
          const members = new Map(
            [...symbol.members].map(([name, member], index) => {
              const settled = values[index];
              const value =
                settled?.kind === "value"
                  ? (ConstantEvaluator.toNumber(settled.value) ?? null)
                  : null;
              return [name, { ...member, value }];
            }),
          );
          return { ...symbol, members };
        }),
      );
    }
    return withValues;
  }

  /**
   * What `ConstantNames` asks, answered from `facts` as `sourceFile` sees
   * them and from the values settled so far. `pending` collects each const
   * and enum a name waited on, for the worklist.
   */
  private static nameFacts(
    facts: IBindingFacts,
    sourceFile: string | null,
    constants: ISettledConstants,
    options: {
      settledLocal: (
        declaration: ILocalDeclaration,
      ) => ILocalDeclaration | undefined;
      files: IFileConstantFacts;
      pending?: string[];
    },
  ): IConstantNameFacts {
    const file = (): string => {
      invariant(
        sourceFile !== null,
        "a bound name's value is its binding's: the walk asks no file of it",
      );
      return sourceFile;
    };
    return {
      bind: (root, name, at) =>
        Program.bindValue(facts, file(), root, name, at),
      scopePathAt: (at) =>
        LexicalFrames.frameAt(Program.framesOf(facts.framesByFile, file()), at)
          .scopePath,
      visibleSymbol: (cName) => Program.visibleSymbolIn(facts, file(), cName),
      visibleMember: (scopePath, name) =>
        Program.visibleMemberIn(facts, file(), scopePath, name),
      scopeTypeOf: (scopePath, name) => {
        const member = Program.visibleMemberIn(facts, file(), scopePath, name);
        return member !== undefined &&
          options.files.isScopeTypeVisibleFrom(
            file(),
            member.fullyQualifiedCName,
          )
          ? member
          : undefined;
      },
      get includesForeignHeader() {
        return options.files.includesForeignHeader(file());
      },
      hidesHeaderName: (name) => options.files.hidesHeaderName(file(), name),
      mayBeHeaderName: (root, name, at) =>
        Program.mayBeHeaderName(facts, options.files, file(), root, name, at),
      foreignValue: (name) =>
        Program.foreignValueIn(facts.foreignValues.get(name), (origin) =>
          options.files.seesForeignSymbol(file(), origin),
        ),
      headerReading: (name, knownForeign) =>
        options.files.headerReading(file(), name, knownForeign),
      qualifiedTypeName: (written) =>
        options.files.qualifiedTypeName(file(), written),
      headerTypeHead: (name) => options.files.headerTypeHead(name),
      headerNeedsStructKeyword: (structName) =>
        options.files.headerNeedsStructKeyword(file(), structName),
      constValue: (symbol) => {
        const value = constants.consts.get(symbol.fullyQualifiedCName);
        if (value === undefined)
          options.pending?.push(symbol.fullyQualifiedCName);
        return value;
      },
      settledLocal: options.settledLocal,
      enumMember: (enumCName, member, spelling, at) =>
        Program.settledMember(facts, constants, enumCName, member, {
          spelling,
          at,
          pending: options.pending,
        }),
    };
  }

  /** A member of an enum other than the one being computed */
  private static settledMember(
    facts: IBindingFacts,
    constants: ISettledConstants,
    enumCName: string,
    member: string,
    where: { spelling: string; at: ISourcePosition; pending?: string[] },
  ): TConstResult {
    const without = (
      reason: "unfolded" | "undeclaredMember",
    ): TConstResult => ({
      kind: "notConstant",
      reason,
      spelling: where.spelling,
      at: where.at,
    });
    const symbol = facts.symbolsByCName.get(enumCName)?.[0];
    const index =
      symbol?.kind === "enum" ? [...symbol.members.keys()].indexOf(member) : -1;
    if (index < 0) return without("undeclaredMember");
    const final = constants.enums.get(enumCName);
    const settled = (final ?? constants.partialEnums?.get(enumCName))?.[index];
    if (settled?.kind === "value") {
      return { kind: "value", value: settled.value, typeName: null };
    }
    // Not settled yet, or settled with no value
    if (final === undefined) where.pending?.push(enumCName);
    return without("unfolded");
  }

  /**
   * Whether a settled const has a value -- integer, float, bool or a named
   * type's (#1739): one answer for
   * whether it waits and whether another round may give it one (#1268 review)
   */
  private static hasValue(settled: TSettledConst | null | undefined): boolean {
    return (
      settled?.kind === "value" ||
      settled?.kind === "float" ||
      settled?.kind === "bool" ||
      settled?.kind === "named"
    );
  }

  private static environment(facts: IConstantNameFacts): IConstantEnvironment {
    return {
      valueOf: (name) => ConstantNames.valueOf(name, facts),
      cTypeName: (typeName, at) => ConstantNames.cTypeName(typeName, at, facts),
      isTypeName: (typeName, at) =>
        ConstantNames.isTypeName(typeName, at, facts),
    };
  }

  /** A value as the compile-time constant `IProgram.constantOf` returns */
  private static foldedOf(result: TConstResult): IFoldedConstant | null {
    if (result.kind !== "value") return null;
    const value = ConstantEvaluator.toNumber(result.value);
    return value === undefined ? null : { value, typeName: result.typeName };
  }

  /**
   * #1175: consts, enum values and dimensions settle together, because each
   * may need another: a dimension names a const, and a const may read a
   * dimension through a length property (`const u32 K <- arr.type_element_count`).
   * Consts settle again only while one has no value and a dimension moved,
   * so a program that converges in one round costs one round (#1863 review:
   * consts settled once, before any dimension, and K had no value). Values
   * only go from none to one, so the rounds are bounded, and the bound is
   * asserted.
   */
  private static settleValues(
    settledByFile: ReadonlyMap<string, ReadonlyArray<TSymbol>>,
    declared: IBindingFacts,
    files: IFileConstantFacts,
  ): {
    readonly constants: ISettledConstants;
    readonly symbolsByFile: Map<string, ReadonlyArray<TSymbol>>;
  } {
    let symbols: ReadonlyMap<string, ReadonlyArray<TSymbol>> = settledByFile;
    const bound = [...settledByFile.values()].flat().length + 2;
    for (let round = 0; ; round += 1) {
      invariant(
        round <= bound,
        "1.4's consts and dimensions settle in a bounded number of rounds",
      );
      const constants = Program.deriveConstants(
        symbols,
        {
          ...declared,
          symbolsByCName: Program.indexByCName(symbols),
          symbolsByIdentity: Program.indexByIdentity(symbols),
        },
        files,
      );
      const next = Program.resolveDimensions(
        Program.withEnumValues(symbols, constants),
        declared,
        constants,
        files,
      );
      const constLacksValue = [...constants.consts.values()].some(
        (settled) => !Program.hasValue(settled),
      );
      if (!constLacksValue || Program.sameDimensions(symbols, next)) {
        return { constants, symbolsByFile: next };
      }
      symbols = next;
    }
  }

  /**
   * Each function's parameter dimensions, settled through the frames' own
   * settled declarations, so a parameter sized by an earlier one reads the
   * value its frame settled -- one answer for the .c and the .h. #1290: each
   * parameter's C name is its frame's settled one, for the same reason.
   */
  private static withSettledParameters(
    symbolsByFile: ReadonlyMap<string, ReadonlyArray<TSymbol>>,
    facts: IBindingFacts,
    constants: ISettledConstants,
    files: IFileConstantFacts,
    settledLocal: (
      declaration: ILocalDeclaration,
    ) => ILocalDeclaration | undefined,
    framesByFile: ReadonlyMap<string, ILexicalFrame>,
  ): Map<string, ReadonlyArray<TSymbol>> {
    const result = new Map<string, ReadonlyArray<TSymbol>>();
    for (const [sourceFile, symbols] of symbolsByFile) {
      const env = Program.environment(
        Program.nameFacts(facts, sourceFile, constants, {
          settledLocal,
          files,
        }),
      );
      const frames = Program.framesOf(framesByFile, sourceFile);
      const parametersByFunction = new Map<
        string,
        ReadonlyArray<ILocalDeclaration>
      >();
      Program.collectSettledParameters(frames, parametersByFunction);
      const rebuilt = new Map<TSymbol, TSymbol>();
      const read = Program.headerReaderIn(files, sourceFile);
      const settled = symbols.map((symbol) => {
        const result = Program.withSettledBounds(
          symbol.kind === "function"
            ? Program.withEmittedParameterNames(
                Program.withResolvedDimensions(symbol, env, read),
                parametersByFunction,
              )
            : symbol,
          env,
        );
        rebuilt.set(symbol, result);
        return result;
      });
      ScopeFunctions.adopt(settled, rebuilt);
      result.set(sourceFile, settled);
    }
    return result;
  }

  /**
   * #1290: every function frame's settled parameters, by where the function
   * is declared -- not by C name, which two declarations share until E0425
   * rejects them
   */
  private static collectSettledParameters(
    frame: ILexicalFrame,
    into: Map<string, ReadonlyArray<ILocalDeclaration>>,
  ): void {
    if (frame.kind === "function") {
      into.set(
        Program.declarationKey(frame.span),
        frame.declarations.filter(
          (declaration) => declaration.kind === "parameter",
        ),
      );
    }
    for (const child of frame.children) {
      Program.collectSettledParameters(child, into);
    }
  }

  /**
   * #1290: a function's parameters, each carrying the C name its frame
   * settled -- the one ADR-057 decision, which the `.h` prototype reads as
   * the `.c` does. ADR-044: and the bounds its frame settled, so a caller in
   * another file narrows an argument by the bounds the body was written for.
   */
  private static withEmittedParameterNames(
    symbol: TSymbol,
    parametersByFunction: ReadonlyMap<string, ReadonlyArray<ILocalDeclaration>>,
  ): TSymbol {
    if (symbol.kind !== "function") return symbol;
    const settled = parametersByFunction.get(
      Program.declarationKey(symbol.span),
    );
    invariant(
      settled?.length === symbol.parameters.length,
      `a function's frame declares each of its parameters (${symbol.fullyQualifiedCName})`,
    );
    return {
      ...symbol,
      parameters: symbol.parameters.map((parameter, index) => {
        invariant(
          settled[index].name === parameter.name,
          `a function's frame declares its parameters in order (${symbol.fullyQualifiedCName})`,
        );
        return {
          ...parameter,
          emittedName: emittedLocalName(settled[index]),
          nameMoves: settled[index].nameMoves,
          overflowBounds: settled[index].overflowBounds,
        };
      }),
    };
  }

  /**
   * ADR-044: a variable's, a struct field's and a function result's bounds,
   * settled once where the declaration stands. A parameter's are its frame's
   * (`withEmittedParameterNames`). The same symbol when it carries none.
   */
  private static withSettledBounds(
    symbol: TSymbol,
    env: IConstantEnvironment,
  ): TSymbol {
    if (symbol.kind === "variable" && symbol.overflowBounds !== null) {
      return {
        ...symbol,
        overflowBounds: OverflowBounds.settled(symbol.overflowBounds, env),
      };
    }
    if (symbol.kind === "function" && symbol.returnOverflowBounds !== null) {
      return {
        ...symbol,
        returnOverflowBounds: OverflowBounds.settled(
          symbol.returnOverflowBounds,
          env,
        ),
      };
    }
    if (symbol.kind !== "struct") return symbol;
    const bounded = [...symbol.fields.values()].some(
      (field) => field.overflowBounds !== null,
    );
    if (!bounded) return symbol;
    return {
      ...symbol,
      fields: new Map(
        [...symbol.fields].map(([name, field]) => [
          name,
          field.overflowBounds === null
            ? field
            : {
                ...field,
                overflowBounds: OverflowBounds.settled(
                  field.overflowBounds,
                  env,
                ),
              },
        ]),
      ),
    };
  }

  /**
   * ADR-044: every settled bounds in each file, by where `(low, high)` is
   * written -- a variable's, a struct field's, a function result's, a local's
   * or parameter's (its frame's), and a cast's. Each was folded once, where
   * its declaration settled; this only finds it again.
   */
  private static indexOverflowBounds(
    symbolsByFile: ReadonlyMap<string, ReadonlyArray<TSymbol>>,
    framesByFile: ReadonlyMap<string, ILexicalFrame>,
    castBoundsByFile: ReadonlyMap<string, ReadonlyArray<IOverflowBounds>>,
  ): Map<string, Map<string, IOverflowBounds>> {
    const index = new Map<string, Map<string, IOverflowBounds>>();
    for (const [sourceFile, symbols] of symbolsByFile) {
      const bounds = [
        ...symbols.flatMap(Program.symbolBounds),
        ...Program.frameBounds(framesByFile.get(sourceFile)),
        ...(castBoundsByFile.get(sourceFile) ?? []),
      ];
      index.set(
        sourceFile,
        new Map(bounds.map((one) => [Program.declarationKey(one.at), one])),
      );
    }
    return index;
  }

  /** A symbol's own bounds: a parameter's are its frame's */
  private static symbolBounds(symbol: TSymbol): IOverflowBounds[] {
    switch (symbol.kind) {
      case "variable":
        return symbol.overflowBounds === null ? [] : [symbol.overflowBounds];
      case "function":
        return symbol.returnOverflowBounds === null
          ? []
          : [symbol.returnOverflowBounds];
      case "struct":
        return [...symbol.fields.values()].flatMap((field) =>
          field.overflowBounds === null ? [] : [field.overflowBounds],
        );
      default:
        return [];
    }
  }

  private static frameBounds(
    frame: ILexicalFrame | undefined,
  ): IOverflowBounds[] {
    if (frame === undefined) return [];
    return [
      ...frame.declarations.flatMap((declaration) =>
        declaration.overflowBounds === null ? [] : [declaration.overflowBounds],
      ),
      ...frame.children.flatMap((child) => Program.frameBounds(child)),
    ];
  }

  /** A function frame and its symbol share the declaration's span */
  private static declarationKey(span: TPosition): string {
    return `${span.line}:${span.column}`;
  }

  /** Tier 2: resolved array dimensions, per file. */
  private static resolveDimensions(
    settledByFile: ReadonlyMap<string, ReadonlyArray<TSymbol>>,
    declared: IBindingFacts,
    constants: ISettledConstants,
    files: IFileConstantFacts,
  ): Map<string, ReadonlyArray<TSymbol>> {
    // #1175: an array may be sized by another's property
    // (`u8[src.type_element_count]`), whose own size may need settling first. So
    // dimensions settle to a fixpoint: each pass binds names over the previous
    // pass's symbols. A size only ever goes from unresolved to a value, so the
    // passes are bounded by the number of symbols; the bound is asserted, so a
    // fault here fails rather than hangs.
    let current = settledByFile;
    const bound = [...settledByFile.values()].flat().length + 2;
    for (let pass = 0; ; pass += 1) {
      invariant(
        pass <= bound,
        "1.4's dimensions settle in a bounded number of passes",
      );
      const facts: IBindingFacts = {
        ...declared,
        symbolsByCName: Program.indexByCName(current),
        symbolsByIdentity: Program.indexByIdentity(current),
      };
      const next = new Map<string, ReadonlyArray<TSymbol>>();
      for (const [sourceFile, symbols] of current) {
        const env = Program.environment(
          Program.nameFacts(facts, sourceFile, constants, {
            settledLocal: SETTLED,
            files,
          }),
        );
        const read = Program.headerReaderIn(files, sourceFile);
        next.set(
          sourceFile,
          symbols.map((symbol) =>
            Program.withResolvedDimensions(symbol, env, read),
          ),
        );
      }
      if (Program.sameDimensions(current, next)) return next;
      current = next;
    }
  }

  /** Whether two passes settled every dimension alike, compared by value */
  private static sameDimensions(
    before: ReadonlyMap<string, ReadonlyArray<TSymbol>>,
    after: ReadonlyMap<string, ReadonlyArray<TSymbol>>,
  ): boolean {
    const sizes = (symbols: ReadonlyMap<string, ReadonlyArray<TSymbol>>) =>
      JSON.stringify(
        [...symbols.values()].flat().map((symbol) => {
          if (symbol.kind === "variable") return symbol.arrayDimensions;
          if (symbol.kind === "function") {
            return symbol.parameters.map((p) => p.arrayDimensions);
          }
          if (symbol.kind === "struct") {
            return [...symbol.fields.values()].map((f) => f.dimensions);
          }
          return null;
        }),
      );
    return sizes(before) === sizes(after);
  }

  /**
   * A file's frames. #1760 review: a file this program does not hold is a
   * caller's bug, not a file with no locals -- falling back would lose every
   * shadowing decision silently, where lexicalFrameAt already asserts
   */
  private static framesOf(
    framesByFile: ReadonlyMap<string, ILexicalFrame>,
    sourceFile: string,
  ): ILexicalFrame {
    const frames = framesByFile.get(sourceFile);
    invariant(frames, `${sourceFile} is a file of this program`);
    return frames;
  }

  /**
   * A declaration `sourceFile` can see, by C name. One it cannot see binds
   * nothing there (#1760 second review): a reopened scope's member from an
   * un-included sibling beat the visible global, and sized `u8[N]` by it
   */
  /**
   * Whether `cName` names a file-scope declaration in the C translation unit
   * generated for `sourceFile`: a cnx symbol of a file in its include closure,
   * or a name the headers of any file in that closure declare, which its
   * generated header includes in turn
   */
  private static declaredInUnitOf(
    facts: IBindingFacts,
    sourceFile: string,
    cName: string,
  ): boolean {
    if (Program.visibleSymbolIn(facts, sourceFile, cName) !== undefined) {
      return true;
    }
    return [...(facts.visibleFiles.get(sourceFile) ?? [])].some(
      (file) => facts.foreignNamesByFile.get(file)?.has(cName) ?? false,
    );
  }

  /** `visibleSymbolIn`, found by scope path and name instead of a C name. */
  private static visibleMemberIn(
    facts: IBindingFacts,
    sourceFile: string,
    scopePath: string,
    name: string,
  ): TSymbol | undefined {
    return Program.visibleIn(
      facts.symbolsByIdentity,
      facts,
      sourceFile,
      Program.identityKey(scopePath, name),
    );
  }

  /** The function `name` means from `scopePath` outward, among visible files */
  private static visibleFunctionFrom(
    facts: IBindingFacts,
    sourceFile: string,
    name: string,
    scopePath: string,
  ): IFunctionSymbol | null {
    const member = Program.visibleMemberIn(facts, sourceFile, scopePath, name);
    if (member?.kind === "function") return member;
    return ScopeUtils.isGlobalScopePath(scopePath)
      ? null
      : Program.visibleFunctionFrom(
          facts,
          sourceFile,
          name,
          ScopeUtils.parentOf(scopePath),
        );
  }

  private static visibleSymbolIn(
    facts: IBindingFacts,
    sourceFile: string,
    cName: string,
  ): TSymbol | undefined {
    return Program.visibleIn(facts.symbolsByCName, facts, sourceFile, cName);
  }

  /** `sourceFile` and every file it includes, however far; it is a file of this program */
  private static closureOf(
    visibleFiles: ReadonlyMap<string, ReadonlySet<string>>,
    sourceFile: string,
  ): ReadonlySet<string> {
    const files = visibleFiles.get(sourceFile);
    invariant(files, `${sourceFile} is a file of this program`);
    return files;
  }

  /**
   * ADR-030: where `sourceFile` sees `symbol`, or undefined where it does
   * not. The one test of whether a file sees a cnx symbol.
   *
   * A file sees what it and its include closure declare. A scope reopened in
   * several files is one symbol, seen through any of its blocks (#2275); it is
   * placed at the first block of the closure, which starts with the file
   * itself and follows its includes, so the order the run declares files in
   * decides nothing.
   *
   * ADR-016: the parts of a scope are one scope, so a file that declares a
   * part also sees members of the scope's other parts, with no include
   * between them (`ScopeParts.filesShowing`).
   */
  private static siteIn(
    sight: TSight,
    sourceFile: string,
    symbol: TSymbol,
  ): ISourceSite | undefined {
    const files = Program.closureOf(sight.visibleFiles, sourceFile);
    if (symbol.kind !== "scope") {
      return files.has(symbol.sourceFile) ||
        ScopeParts.filesShowing(
          sight.scopeParts,
          symbol.scopePath,
          sourceFile,
        ).includes(symbol.sourceFile)
        ? BindingSite.ofSymbol(symbol)
        : undefined;
    }
    const blocks = [...symbol.declarationSites.values()];
    for (const file of files) {
      const block = blocks.find((site) => site.sourcePath === file);
      if (block !== undefined) return block;
    }
    return undefined;
  }

  /**
   * ADR-030: the symbol `key` finds in `index`, where `sourceFile` or a file
   * in its include closure declares it. Every lookup of a cnx declaration for
   * a file is this one, by C name or by identity.
   */
  private static visibleIn(
    index: ReadonlyMap<string, readonly TSymbol[]>,
    sight: TSight,
    sourceFile: string,
    key: string,
  ): TSymbol | undefined {
    return index
      .get(key)
      ?.find(
        (symbol) => Program.siteIn(sight, sourceFile, symbol) !== undefined,
      );
  }

  /**
   * #1668: what a value name means at a position -- the one place a spelling
   * becomes a declaration.
   *
   * A bare name: the innermost local, then the enclosing scope's member,
   * then a file-scope global, then a cnx scope, then a C/C++ header name.
   * `this.x` is the enclosing scope's member only; `global.x` is a
   * file-scope global, a cnx scope or a header name, never a local or a
   * member. Scope members and globals are found by C-name identity, never by a
   * first bare-name match, so a reopened scope in another file binds too.
   */
  private static bindValue(
    facts: IBindingFacts,
    sourceFile: string,
    root: TChainRoot,
    name: string,
    at: TPosition,
  ): TValueBinding | null {
    return Program.lookUp(
      facts,
      sourceFile,
      root,
      name,
      at,
      DefinitionPoint.isDefinedAt,
    );
  }

  /**
   * `bindValue`'s order, with `isDefinedAt` deciding whether a declaration of
   * `sourceFile` is there yet. Binding passes `DefinitionPoint`'s; reach
   * passes one that counts every declaration, to find the one binding skipped.
   */
  private static lookUp(
    facts: IBindingFacts,
    sourceFile: string,
    root: TChainRoot,
    name: string,
    at: TPosition,
    isDefinedAt: TDefinedAt,
  ): TValueBinding | null {
    const frames = Program.framesOf(facts.framesByFile, sourceFile);
    const scopePath = LexicalFrames.frameAt(frames, at).scopePath;
    const local =
      root === null
        ? LexicalFrames.declarationAt(frames, name, at, isDefinedAt)
        : null;
    if (local) {
      return { kind: "local", declaration: local, scopePath };
    }
    return Program.bindOutside(
      facts,
      sourceFile,
      scopePath,
      root,
      name,
      at,
      isDefinedAt,
    );
  }

  /**
   * #1643 review: what a use of the declaration whose declarator `name` is at
   * `declarator` binds to, found by identity: its local, else the file-scope
   * or member variable of that C name `sourceFile` declares
   */
  private static declarationOf(
    facts: IBindingFacts,
    sourceFile: string,
    name: string,
    declarator: TPosition,
  ): TValueBinding | null {
    const frames = Program.framesOf(facts.framesByFile, sourceFile);
    const scopePath = LexicalFrames.frameAt(frames, declarator).scopePath;
    const local = LexicalFrames.declarationDeclaredAt(frames, declarator);
    if (local) {
      return { kind: "local", declaration: local, scopePath };
    }
    const symbol = facts.symbolsByIdentity
      .get(Program.identityKey(scopePath, name))
      ?.find((declared) => declared.sourceFile === sourceFile);
    return symbol?.kind === "variable" ? { kind: "variable", symbol } : null;
  }

  /**
   * Whether a variable is not there yet at `at` in `sourceFile` (ADR-030):
   * its declaration is below the use. One of the file is below until it
   * closes. One of a later part of its scope is below every position of the
   * file, as that part is written below this one (ADR-016).
   *
   * A scope's variable is the exception (#2275), and it shadows a global of
   * its name wherever the exception holds (ADR-057). Inside a function: it
   * is storage, which the program holds before any function runs, so a
   * function names it wherever the scope declares it. In a declaration of
   * its own scope, in the file that declares it: a scope declares its
   * variables in any order (ADR-016), and C is given them in the order their
   * initializers and sizes need (`VariableNeeds`). Its own declaration is
   * not above it in any order, so its own name stays undefined there. No
   * position outside the scope is asked about here: only a declaration of
   * its own scope reaches a scope's variable by `name` or `this.name`, since
   * a scope holds no scope (ADR-016).
   *
   * A declaration of a part names the variables of the parts before it,
   * whatever line a later part declares one on.
   */
  private static closesAfter(
    facts: Pick<IBindingFacts, "framesByFile" | "scopeParts">,
    symbol: TSymbol,
    sourceFile: string,
    at: TPosition,
    isDefinedAt: TDefinedAt = DefinitionPoint.isDefinedAt,
  ): boolean {
    if (symbol.kind !== "variable") return false;
    if (!Program.isDeclaredBelow(facts, symbol, sourceFile, at, isDefinedAt)) {
      return false;
    }
    if (symbol.scopePath === "") return true;
    const frames = Program.framesOf(facts.framesByFile, sourceFile);
    if (LexicalFrames.isInFunction(frames, at)) return false;
    const isBelowInItsFile =
      symbol.sourceFile === sourceFile &&
      SourceOrder.compare(symbol.span, at) > 0;
    return !isBelowInItsFile;
  }

  /**
   * Whether a declaration `sourceFile` sees is below `at`: one of the file
   * is below until it closes, and one of a later part of its scope is below
   * every position of the file, as that part is written below this one
   * (ADR-016)
   */
  private static isDeclaredBelow(
    facts: Pick<IBindingFacts, "scopeParts">,
    symbol: Parameters<TDefinedAt>[0] & TSymbol,
    sourceFile: string,
    at: TPosition,
    isDefinedAt: TDefinedAt,
  ): boolean {
    return symbol.sourceFile === sourceFile
      ? !isDefinedAt(symbol, at)
      : ScopeParts.isLaterPart(
          facts.scopeParts,
          symbol.scopePath,
          sourceFile,
          symbol.sourceFile,
        ) && !isDefinedAt(symbol, Program.ABOVE_EVERY_DECLARATION);
  }

  /**
   * Why a struct, an enum or a bitmap cannot be named at `at` in
   * `sourceFile` (ADR-030), or null when it can.
   *
   * A type is named after its definition. A scope is the exception (#2275):
   * it declares its types in any order, and C is given them in the order
   * their fields need (ADR-016). So a declaration of a scope names a type of
   * that scope wherever the file declares it, and the body of a function of
   * the scope names one that a later part declares too. The one thing no
   * order allows is a struct that holds itself.
   *
   * A signature, a variable and a field of a part name the types of the
   * parts before it: each part's header declares its own.
   */
  private static typeNotUsableAt(
    facts: Pick<IBindingFacts, "framesByFile" | "scopeParts"> & {
      readonly symbolsByFile: ReadonlyMap<string, ReadonlyArray<TSymbol>>;
      readonly structHolds: IStructHolds;
    },
    symbol: TSymbol,
    sourceFile: string,
    at: TPosition,
  ): TTypeNotUsable | null {
    if (
      symbol.kind !== "struct" &&
      symbol.kind !== "enum" &&
      symbol.kind !== "bitmap"
    ) {
      return null;
    }
    const frames = Program.framesOf(facts.framesByFile, sourceFile);
    const inOwnScope =
      symbol.scopePath !== "" &&
      LexicalFrames.frameAt(frames, at).scopePath === symbol.scopePath;
    const inAnyOrder =
      inOwnScope &&
      (symbol.sourceFile === sourceFile ||
        LexicalFrames.functionBodyScopeAt(frames, at) === symbol.scopePath);
    if (!inAnyOrder) {
      return Program.isDeclaredBelow(
        facts,
        symbol,
        sourceFile,
        at,
        DefinitionPoint.isDefinedAt,
      )
        ? { kind: "definedBelow" }
        : null;
    }
    const holder =
      symbol.kind === "struct"
        ? Program.structHolding(facts.symbolsByFile.get(sourceFile) ?? [], at)
        : undefined;
    if (holder === undefined) return null;
    const chain = facts.structHolds.chainTo(
      symbol.fullyQualifiedCName,
      holder.fullyQualifiedCName,
    );
    return chain === null
      ? null
      : { kind: "holdsItself", chain: [holder.cnxScopedName, ...chain] };
  }

  /** The struct of a file whose definition `at` is inside */
  private static structHolding(
    symbols: ReadonlyArray<TSymbol>,
    at: TPosition,
  ): IStructSymbol | undefined {
    return symbols.find(
      (symbol): symbol is IStructSymbol =>
        symbol.kind === "struct" &&
        SourceOrder.compare(symbol.span, at) <= 0 &&
        !DefinitionPoint.isDefinedAt(symbol, at),
    );
  }

  /** A position no declaration has closed at */
  private static readonly ABOVE_EVERY_DECLARATION: TPosition = {
    line: 0,
    column: 0,
  };

  /**
   * #2019: whether the spelling names a declaration of `sourceFile` that has
   * not closed at `at`: what `bindValue` would bind were every declaration
   * already defined, when that one is not defined yet.
   */
  private static isUnclosedAt(
    facts: IBindingFacts,
    sourceFile: string,
    root: TChainRoot,
    name: string,
    at: TPosition,
  ): boolean {
    const reached = Program.lookUp(
      facts,
      sourceFile,
      root,
      name,
      at,
      Program.EVERY_DECLARATION_DEFINED,
    );
    if (reached?.kind === "local") {
      return !DefinitionPoint.isDefinedAt(reached.declaration, at);
    }
    return (
      reached?.kind === "variable" &&
      Program.closesAfter(facts, reached.symbol, sourceFile, at)
    );
  }

  private static readonly EVERY_DECLARATION_DEFINED: TDefinedAt = () => true;

  /**
   * ADR-030 / #2019: whether a spelling nothing binds at `at` may be a
   * header's `#define`, which reaches no symbol table: the file includes a C
   * or C++ header, and no declaration of the file would bind it there were
   * it closed. One that would is cnx's, and not defined yet (E0427). #1881:
   * nor may it be a header name the file cannot see. `this.x` asks the
   * enclosing scope alone, and no header declares a member of a cnx scope.
   */
  private static mayBeHeaderName(
    facts: IBindingFacts,
    files: IFileConstantFacts,
    sourceFile: string,
    root: TChainRoot,
    name: string,
    at: TPosition,
  ): boolean {
    return (
      root !== "this" &&
      files.includesForeignHeader(sourceFile) &&
      !files.hidesHeaderName(sourceFile, name) &&
      !Program.isUnclosedAt(facts, sourceFile, root, name, at)
    );
  }

  /**
   * The binding a name has when no local declares it, as seen from inside
   * `scopePath` -- `bindValue`'s order past its locals, and the whole order
   * for a declaration at file or scope level, where no local is in view.
   */
  private static bindOutside(
    facts: IBindingFacts,
    sourceFile: string,
    scopePath: string,
    root: TChainRoot,
    name: string,
    at: TPosition,
    isDefinedAt: TDefinedAt,
  ): TValueBinding | null {
    // #1643: a variable this file has not finished declaring is not there yet
    const visibleSymbol = (cName: string): TSymbol | undefined => {
      const symbol = Program.visibleSymbolIn(facts, sourceFile, cName);
      return symbol !== undefined &&
        Program.closesAfter(facts, symbol, sourceFile, at, isDefinedAt)
        ? undefined
        : symbol;
    };
    const visibleMember = (
      memberScopePath: string,
      memberName: string,
    ): TSymbol | undefined => {
      const symbol = Program.visibleMemberIn(
        facts,
        sourceFile,
        memberScopePath,
        memberName,
      );
      return symbol !== undefined &&
        Program.closesAfter(facts, symbol, sourceFile, at, isDefinedAt)
        ? undefined
        : symbol;
    };
    const boundTo = (symbol: TSymbol | undefined): TValueBinding | null => {
      if (symbol?.kind === "variable") return { kind: "variable", symbol };
      if (symbol?.kind === "function") return { kind: "function", symbol };
      return null;
    };
    const declared = (cName: string): TValueBinding | null =>
      boundTo(visibleSymbol(cName));
    const scope = (): TValueBinding | null =>
      visibleMember("", name)?.kind === "scope"
        ? { kind: "scope", scopePath: name }
        : null;
    const foreign = (): TValueBinding | null =>
      (facts.foreignNamesByFile.get(sourceFile)?.has(name) ?? false)
        ? { kind: "foreign", name }
        : null;

    // #1760 review: ADR-057 puts a member the enclosing scope declares first,
    // whatever its kind. A type binds no value, but it still hides a global
    // of the name; the step used to accept variables alone, so a scope
    // function let the global answer while emission wrote the function.
    const member =
      scopePath === "" ? undefined : visibleMember(scopePath, name);
    if (root === "this") {
      return boundTo(member);
    }
    if (root === "global") {
      // #1668 review: a header's name too. `global.` is how a scope reaches
      // one its own member shadows, and binding nothing left it untyped.
      return declared(name) ?? scope() ?? foreign();
    }
    if (member !== undefined) {
      return boundTo(member);
    }
    return declared(name) ?? scope() ?? foreign();
  }

  /**
   * #1175: the header variables and functions, by name -- what a constant
   * expression naming one is worth (a length property of an array; no value
   * otherwise)
   */
  /**
   * #1881: each file's C and C++ names -- those a header it includes itself
   * declares. A header's names are visible nowhere else.
   */
  private static foreignNamesByFile(
    foreign: IForeignSymbols,
    headerPathsByFile: ReadonlyMap<string, ReadonlySet<string>>,
  ): ReadonlyMap<string, ReadonlySet<string>> {
    const byHeader = new Map<string, Set<string>>();
    for (const symbol of [...foreign.c, ...foreign.cpp]) {
      const names = byHeader.get(symbol.sourceFile) ?? new Set<string>();
      names.add(symbol.name);
      byHeader.set(symbol.sourceFile, names);
    }
    return new Map(
      [...headerPathsByFile].map(([file, headers]) => [
        file,
        new Set(
          [...headers].flatMap((header) => [...(byHeader.get(header) ?? [])]),
        ),
      ]),
    );
  }

  /** A header variable's value, with why a macro dimension stayed unread */
  private static foreignVariable(
    symbol: {
      type: string;
      arrayDimensions?: ReadonlyArray<number | string>;
      sourceFile: string;
    },
    unreadDimensions: ReadonlyMap<string, IUnreadBitWidth>,
  ): IForeignValue {
    const dimensions = symbol.arrayDimensions ?? [];
    const unread = dimensions
      .filter((d): d is string => typeof d === "string" && d !== "")
      .map((d) =>
        unreadDimensions.get(SymbolTable.dimensionKey(symbol.sourceFile, d)),
      )
      .find((why) => why !== undefined);
    return unread === undefined
      ? { kind: "variable", type: symbol.type, dimensions }
      : { kind: "variable", type: symbol.type, dimensions, unread };
  }

  private static foreignValues(
    foreign: IForeignSymbols,
  ): ReadonlyMap<string, ReadonlyArray<IDeclaredForeignValue>> {
    const values = new Map<string, IDeclaredForeignValue[]>();
    for (const symbol of [...foreign.c, ...foreign.cpp]) {
      const value: IForeignValue | null =
        symbol.kind === "variable"
          ? Program.foreignVariable(symbol, foreign.unreadDimensions)
          : symbol.kind === "function"
            ? { kind: "function" }
            : null;
      if (value === null) continue;
      const declared = values.get(symbol.name) ?? [];
      declared.push({
        origin: symbol,
        value,
        disputed: foreign.disputedHeaders.has(symbol.sourceFile),
      });
      values.set(symbol.name, declared);
    }
    return values;
  }

  /**
   * #2474: `table` as each file reads it -- the one place a file's headers
   * choose among same-named declarations, and the macros its compiler
   * expands in a struct's members name (Devin, #2746) -- one view per file
   */
  private static fileViews(
    table: SymbolTable,
    headerPathsByFile: ReadonlyMap<string, ReadonlySet<string>> | undefined,
    memberMacros: ReadonlyMap<string, IMemberMacros>,
  ): (sourceFile: string) => IResolvedSymbols {
    return Program.perFile((sourceFile) =>
      table.seenFrom(
        headerPathsByFile?.get(sourceFile) ?? EMPTY_NAMES,
        memberMacros.get(sourceFile),
      ),
    );
  }

  /**
   * A fact of one file, built on the file's first ask and kept for the build:
   * every later ask about the file gets the same object
   */
  private static perFile<T>(
    build: (sourceFile: string) => T,
  ): (sourceFile: string) => T {
    const built = new Map<string, T>();
    return (sourceFile) => {
      if (!built.has(sourceFile)) built.set(sourceFile, build(sourceFile));
      return built.get(sourceFile) as T;
    };
  }

  /**
   * #2474: the value `name` names in a file: the first of the declarations
   * its own headers make (`ForeignRedeclaration.pool`), its array bound the
   * one C composes from all of them, as `SymbolTable.getCSymbol`'s is. Not
   * in a header its including files read differently (#2514).
   */
  private static foreignValueIn(
    declared: ReadonlyArray<IDeclaredForeignValue> | undefined,
    sees: (origin: IForeignOrigin) => boolean,
  ): IForeignValue | null {
    const pool = ForeignRedeclaration.pool(declared ?? [], (entry) =>
      sees(entry.origin),
    );
    // One declared through an array typedef writes no dimensions: the one
    // that writes them is its type, rather than its element type
    const first =
      pool[0]?.value.kind === "variable" &&
      pool[0].value.dimensions.length === 0
        ? (pool.find(
            (entry) =>
              entry.value.kind === "variable" &&
              entry.value.dimensions.length > 0,
          ) ?? pool[0])
        : pool[0];
    if (first?.value.kind !== "variable") return first?.value ?? null;
    if (pool.some((entry) => entry.disputed)) {
      return first.value.dimensions.includes("")
        ? { ...first.value, disputed: true }
        : first.value;
    }
    return {
      ...first.value,
      dimensions: ForeignRedeclaration.dimensions(
        first.value.dimensions,
        pool.flatMap((entry) =>
          entry.value.kind === "variable" ? [entry.value.dimensions] : [],
        ),
      ),
    };
  }

  /**
   * The canonical-identity index.
   *
   * First declaration wins, matching the run-wide symbol table's own
   * precedence. A genuine clash is a diagnostic 2.1 owns, not a silent
   * overwrite here.
   */
  /** The key `memberOf` finds a symbol by: its own scope path and name (#2116). */
  /**
   * The scope type `name` declared in `scopePath` that `sourceFile` can see,
   * found by identity (#2116). One answer for settling, the frames and
   * `IProgram.scopeTypeOf`, so none of them encodes a name to ask about.
   */
  private static scopeTypeIn(
    byIdentity: ReadonlyMap<string, readonly TSymbol[]>,
    sight: TSight,
    isScopeTypeVisibleFrom: (
      sourceFile: string,
      qualifiedName: string,
    ) => boolean,
    sourceFile: string,
  ): TMemberLookup {
    return (scopePath, name) => {
      const member = Program.visibleIn(
        byIdentity,
        sight,
        sourceFile,
        Program.identityKey(scopePath, name),
      );
      return member !== undefined &&
        isScopeTypeVisibleFrom(sourceFile, member.fullyQualifiedCName)
        ? member
        : undefined;
    };
  }

  /** `scopeTypeIn`'s answer as the C name 3-Declare stored on the type */
  private static scopeTypeCNameIn(
    scopeTypeOf: TMemberLookup,
  ): (scopePath: string, name: string) => string | undefined {
    return (scopePath, name) =>
      scopeTypeOf(scopePath, name)?.fullyQualifiedCName;
  }

  private static identityKey(scopePath: string, name: string): string {
    return `${scopePath}\u0000${name}`;
  }

  /**
   * Every symbol by the identity 3-Declare gave it, so a site that holds a
   * scope path and a written name finds the symbol without encoding a C name
   * to search by (#2116: compute once, then read). First symbol wins, as in
   * `indexByCName`.
   */
  private static indexByIdentity(
    symbolsByFile: ReadonlyMap<string, ReadonlyArray<TSymbol>>,
  ): Map<string, readonly TSymbol[]> {
    return Program.indexBy(symbolsByFile, (symbol) =>
      Program.identityKey(symbol.scopePath, symbol.name),
    );
  }

  /** Every declaration under its key, in the order the files were declared */
  private static indexBy(
    symbolsByFile: ReadonlyMap<string, ReadonlyArray<TSymbol>>,
    keyOf: (symbol: TSymbol) => string,
  ): Map<string, readonly TSymbol[]> {
    const index = new Map<string, TSymbol[]>();
    for (const symbols of symbolsByFile.values()) {
      for (const symbol of symbols) {
        const key = keyOf(symbol);
        const declared = index.get(key);
        if (declared === undefined) index.set(key, [symbol]);
        else declared.push(symbol);
      }
    }
    return index;
  }

  /**
   * ADR-029 §2: the callback types some struct's field has, an array field's
   * element included, by C name, from every file's settled structs
   */
  private static nominalCallbackTypes(
    symbolsByFile: ReadonlyMap<string, ReadonlyArray<TSymbol>>,
  ): ReadonlySet<string> {
    const types = new Set<string>();
    for (const symbols of symbolsByFile.values()) {
      for (const symbol of symbols) {
        if (symbol.kind !== "struct") continue;
        for (const field of symbol.fields.values()) {
          const callback = SettledCallback.nameOf(field.type);
          if (callback !== null) types.add(callback);
        }
      }
    }
    return types;
  }

  private static indexByCName(
    symbolsByFile: ReadonlyMap<string, ReadonlyArray<TSymbol>>,
  ): Map<string, readonly TSymbol[]> {
    return Program.indexBy(
      symbolsByFile,
      (symbol) => symbol.fullyQualifiedCName,
    );
  }

  /**
   * Tier 2: every enum the program declares.
   *
   * Header generation needs "is this enum declared anywhere" to decide it must
   * not forward-declare one from an include (#478). Aggregating it from
   * per-file views as they accumulated made the answer depend on topological
   * order, which holds only while the include graph is acyclic (#1167).
   */
  private static deriveKnownEnums(
    symbolsByFile: ReadonlyMap<string, ReadonlyArray<TSymbol>>,
  ): Set<string> {
    const knownEnums = new Set<string>();
    for (const symbols of symbolsByFile.values()) {
      for (const symbol of symbols) {
        if (symbol.kind === "enum") {
          knownEnums.add(symbol.fullyQualifiedCName);
        }
      }
    }
    return knownEnums;
  }

  /**
   * Tier 2: external struct fields.
   *
   * Which fields a struct declared in a C/C++ header has, for ADR-016
   * initialization analysis. Array fields are excluded (#355): an array field
   * is not something an initializer must name. A struct whose every field is an
   * array contributes nothing to ask about, so it is absent rather than
   * present-and-empty.
   */
  private static deriveExternalStructFields(
    headerStructFields: ReadonlyMap<
      string,
      ReadonlyMap<string, IStructFieldInfo>
    >,
  ): Map<string, ReadonlySet<string>> {
    const externalStructFields = new Map<string, ReadonlySet<string>>();
    for (const [structName, fieldMap] of headerStructFields) {
      const nonArrayFields = new Set<string>();
      for (const [fieldName, fieldInfo] of fieldMap) {
        if (
          !fieldInfo.arrayDimensions ||
          fieldInfo.arrayDimensions.length === 0
        ) {
          nonArrayFields.add(fieldName);
        }
      }
      if (nonArrayFields.size > 0) {
        externalStructFields.set(structName, nonArrayFields);
      }
    }
    return externalStructFields;
  }

  /**
   * A variable, a function's parameters or a struct's fields, with array
   * dimensions that name consts replaced by their values.
   *
   * A dimension that is still an identifier makes the generated type
   * variably-modified, which MISRA C:2012 Rule 18.8 forbids, so this has to
   * happen before anything renders the type -- and it cannot happen in 1.3,
   * because the const may be declared in another file. Each dimension folds
   * from its plain-data form by the one evaluator (#1175), so the .c and the
   * .h read one size; one a C macro names is written for C to evaluate, from
   * its structure, never from source text.
   *
   * REBUILT, not mutated. Identity is preserved when nothing moved, so the
   * common case allocates nothing and a consumer comparing by reference still
   * sees one object.
   */
  private static withResolvedDimensions(
    symbol: TSymbol,
    env: IConstantEnvironment,
    read: THeaderTypeReader,
  ): TSymbol {
    if (
      symbol.kind === "variable" &&
      symbol.isArray &&
      symbol.arrayDimensions
    ) {
      const dimensions = Program.resolvedDimensions(
        symbol.arrayDimensions,
        symbol.arrayDimensionExprs,
        env,
      );
      return dimensions === symbol.arrayDimensions
        ? symbol
        : { ...(symbol as IVariableSymbol), arrayDimensions: dimensions };
    }
    if (symbol.kind === "function") {
      let changed = false;
      const parameters = symbol.parameters.map((parameter) => {
        if (!parameter.arrayDimensions) return parameter;
        const dimensions = Program.resolvedDimensions(
          parameter.arrayDimensions,
          parameter.arrayDimensionExprs,
          env,
        );
        if (dimensions === parameter.arrayDimensions) return parameter;
        changed = true;
        return { ...parameter, arrayDimensions: dimensions };
      });
      const returnType = Program.withResolvedReturn(symbol, env, read);
      return changed || returnType !== symbol.returnType
        ? { ...symbol, parameters, returnType }
        : symbol;
    }
    if (symbol.kind === "struct") {
      let changed = false;
      const fields = new Map(
        [...symbol.fields].map(([name, field]) => {
          if (!field.dimensions) return [name, field];
          const dimensions = Program.resolvedDimensions(
            field.dimensions,
            field.dimensionExprs,
            env,
          );
          if (dimensions === field.dimensions) return [name, field];
          changed = true;
          return [name, { ...field, dimensions }];
        }),
      );
      return changed ? { ...symbol, fields } : symbol;
    }
    return symbol;
  }

  /**
   * #1209: an array return's dimensions, settled as a variable's are. A
   * return type a C header's array typedef names is the array it names, as
   * ADR-035 judges the typedef everywhere: `hw_bytes_t give()` fills a
   * `uint8_t[4]` its caller supplies, as `u8[4] give()` does, since C returns
   * no array (#2491)
   */
  private static withResolvedReturn(
    symbol: IFunctionSymbol,
    env: IConstantEnvironment,
    read: THeaderTypeReader,
  ): TType {
    const type = symbol.returnType;
    if (type.kind !== "array") {
      const shape = HeaderReading.arrayOf(type, [], read);
      return shape.dimensions.length === 0
        ? type
        : {
            kind: "array",
            elementType: shape.type,
            dimensions: shape.dimensions,
          };
    }
    const dimensions = Program.resolvedDimensions(
      type.dimensions,
      symbol.returnDimensionExprs,
      env,
    );
    return dimensions === type.dimensions ? type : { ...type, dimensions };
  }

  /** `sourceFile`'s header types, as `IFileConstantFacts` reads them */
  private static headerReaderIn(
    files: IFileConstantFacts,
    sourceFile: string,
  ): THeaderTypeReader {
    return (name, knownForeign) =>
      files.headerReading(sourceFile, name, knownForeign);
  }

  /**
   * Each dimension 1.3 could not size, settled from what was written; the same
   * array when 1.3 sized them all
   */
  private static resolvedDimensions(
    dimensions: ReadonlyArray<number | string>,
    exprs: ReadonlyArray<TConstExpr | null> | undefined,
    env: IConstantEnvironment,
  ): ReadonlyArray<number | string> {
    if (!exprs?.some((expr) => expr !== null)) return dimensions;
    return dimensions.map((dimension, i) => {
      const expr = exprs[i];
      return expr ? ConstantFold.dimension(expr, env) : dimension;
    });
  }
}

export default Program;
