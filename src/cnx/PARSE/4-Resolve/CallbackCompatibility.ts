/**
 * Which functions are used as ADR-029 callbacks, across the whole program.
 *
 * A function assigned to a callback typedef must keep the typedef's parameter
 * shape, so it may not take #268 auto-const or ADR-006 pass-by-value. That makes
 * "is this function used as a callback?" a fact the generated signature depends
 * on — and the use can be in a different file from the declaration, so it is a
 * cross-file fact.
 *
 * It was accumulated instead. `FunctionCallAnalyzer` recorded it as a side
 * effect while analyzing each file during rendering, into a mutable static that
 * `CodeGenState.reset()` deliberately skipped so the entries would survive —
 * which means a file rendered early saw fewer callbacks than one rendered late,
 * and its signatures were decided on a partial answer. #1511 derived it over
 * every tree before anything renders, and #1452 removed the static.
 *
 * #1825: what remained was running that analyzer over every tree, diagnostics
 * discarded, for the map it filled as a side effect -- from the orchestration
 * layer, because `PARSE/` may not import `TRANSPILE/`. 1.3 now records where
 * each file names what may be a function (`CallbackUseCollector`), and the rule
 * that decides which of those uses is a callback is here, its one owner.
 *
 * #1601: which function a use names is the binder's answer (`WrittenBinding`),
 * asked where the name is written. 1.3 read it from the spelling, so
 * `global.onUp` named nothing, a bare name in a scope named the global and not
 * the scope's own member, and a local named the function it hides. 2.1 asks
 * the same rule of the expressions it analyzes, so the map and the analyzers
 * that read it cannot name two functions for one spelling.
 *
 * #1544: a function is recognized wherever it is declared. Both recognition
 * rules once gated on the functions the USING file declares, so a callback
 * target in another file was missed and took ordinary parameter rules --
 * emitting a signature that no longer matched the typedef it was assigned to,
 * at transpile exit 0.
 */

import CPointerParameter from "../../utils/CPointerParameter";
import CallbackParameterShape from "../../utils/CallbackParameterShape";
import DeclaredTypeFacts from "../../utils/DeclaredTypeFacts";
import ParameterByValue from "../../utils/ParameterByValue";
import ReturnBuffer from "../../utils/ReturnBuffer";
import SymbolTypeResolver from "../../utils/TypeResolver";
import TypedefParamParser from "../../utils/TypedefParamParser";
import WrittenBinding from "../../utils/WrittenBinding";
import invariant from "../../utils/invariant";
import type IBinderContext from "../../types/IBinderContext";
import type ICallbackWiring from "../../types/ICallbackWiring";
import type IResolvedSymbols from "../../types/IResolvedSymbols";
import type IFileSymbols from "../../types/IFileSymbols";
import type IFunctionPointerReading from "../../utils/types/IFunctionPointerReading";
import type ICallbackShapeFacts from "../../utils/types/ICallbackShapeFacts";
import type IByValueFacts from "../../utils/types/IByValueFacts";
import type ICodeGenSymbols from "../../types/ICodeGenSymbols";
import type IFunctionSymbol from "../../types/symbols/IFunctionSymbol";
import type TCallbackUse from "../../types/TCallbackUse";
import type IProgramCallbacks from "./types/IProgramCallbacks";

/** What 1.4 already holds when it settles each wiring's C signature */
interface ISignatureFacts {
  readonly cppMode: boolean;
  readonly symbolsFor: (sourceFile: string) => ICodeGenSymbols | undefined;
  readonly passByValueParams: ReadonlyMap<string, ReadonlySet<string>>;
  readonly knownEnums: ReadonlySet<string>;
}

/** A wiring before its C signature is settled from it */
type TPendingWiring = Omit<ICallbackWiring, "signature">;

class CallbackCompatibility {
  /**
   * @param files every file's `IFileSymbols`, in declaration order, with the
   *   symbols 1.4 settled
   * @param symbolTableFor the C and C++ header symbols as a file reads them,
   *   for the typedefs (#2474)
   * @param binder 1.4's two lookups, which say what a written name is
   * @param typedAsCallback per file, the functions its declared types were
   *   settled as (ADR-029's function-as-type): the answer the settle stored,
   *   so a type's name is read here by no second rule (#1601)
   * @returns the functions used as callbacks, and for each one wired to a C
   *   callback typedef, how that takes each of its parameters -- by the
   *   declarations the using file sees, so its definition and every call agree
   */
  static derive(
    files: ReadonlyArray<IFileSymbols>,
    symbolTableFor: (sourceFile: string) => IResolvedSymbols,
    binder: IBinderContext["program"],
    typedAsCallback: ReadonlyMap<string, ReadonlySet<string>>,
    owner: ISignatureFacts,
  ): IProgramCallbacks {
    // In declaration order and source order: a later use of a function wins
    // the typedef an earlier one recorded.
    const pending = new Map<
      string,
      {
        readonly declared: IFunctionSymbol;
        readonly callback: IFunctionPointerReading;
        readonly symbolTable: IResolvedSymbols;
        readonly sourceFile: string;
      }
    >();
    // ADR-071: a function a declared type names is used as a callback
    const used = new Set<string>(
      [...typedAsCallback.values()].flatMap((inFile) => [...inFile]),
    );
    for (const file of files) {
      const symbolTable = symbolTableFor(file.sourceFile);
      const context = { sourceFile: file.sourceFile, program: binder };
      for (const use of file.callbackUses) {
        const declared = WrittenBinding.functionNamed(use.written, context);
        if (declared === null) continue;
        used.add(declared.fullyQualifiedCName);
        const callback = CallbackCompatibility.callbackTypedefOf(
          use,
          symbolTable,
          context,
        );
        if (callback !== null) {
          pending.set(declared.fullyQualifiedCName, {
            declared,
            callback,
            symbolTable,
            sourceFile: file.sourceFile,
          });
        }
      }
    }
    const allWired = new Set(pending.keys());
    const wirings = new Map<string, ICallbackWiring>();
    for (const [name, entry] of pending) {
      const wiring = CallbackCompatibility.wiring(
        entry.declared,
        entry.callback,
        entry.symbolTable,
      );
      wirings.set(
        name,
        CallbackCompatibility.withSignature(
          wiring,
          entry.declared,
          entry.symbolTable,
          entry.sourceFile,
          allWired,
          owner,
        ),
      );
    }
    return { wirings, used };
  }

  /** The C signature 2.2 writes for a wiring, stored beside it (#2886) */
  private static withSignature(
    wiring: TPendingWiring,
    declared: IFunctionSymbol,
    symbolTable: IResolvedSymbols,
    sourceFile: string,
    allWired: ReadonlySet<string>,
    owner: ISignatureFacts,
  ): ICallbackWiring {
    const symbols = owner.symbolsFor(sourceFile);
    invariant(symbols !== undefined, `no symbols for ${sourceFile}`);
    const byValue: IByValueFacts = {
      program: null,
      isKnownStruct: (typeName) =>
        DeclaredTypeFacts.isStruct(symbols, symbolTable, typeName),
      passesByValueScalar: (functionName, paramName) =>
        owner.passByValueParams.get(functionName)?.has(paramName) ?? false,
      isCallbackCompatibleFunction: (functionName) =>
        allWired.has(functionName),
      isKnownEnum: (typeName) => owner.knownEnums.has(typeName),
    };
    const facts: ICallbackShapeFacts = {
      program: null,
      symbols,
      symbolTable,
      byValue,
    };
    return {
      ...wiring,
      signature: CallbackParameterShape.wiredFunctionType(
        declared,
        wiring,
        facts,
        owner.cppMode,
      ),
    };
  }

  /** How the callback typedef a function is wired to takes its parameters */
  private static wiring(
    declared: IFunctionSymbol,
    typedef: IFunctionPointerReading,
    symbolTable: IResolvedSymbols,
  ): TPendingWiring {
    const takes = TypedefParamParser.parameterTypes(
      typedef.function.parameters,
    );
    return {
      name: typedef.name,
      takes: declared.parameters.map((parameter, index) => {
        const taken =
          takes[ReturnBuffer.cParameterIndex(declared.returnType, index)];
        return taken === undefined ||
          ParameterByValue.keepsDeclaredCType(parameter)
          ? null
          : CPointerParameter.taking(
              taken,
              {
                type: SymbolTypeResolver.getTypeName(parameter.type),
                isArray: parameter.isArray,
              },
              symbolTable,
            );
      }),
    };
  }

  /**
   * The C callback typedef a use assigns its function to, or null when the
   * use is not a callback position. `functionPointedTo` reads each place's C
   * type: a typedef name, a C parameter's type or declarator, or C's
   * adjustment of a function type parameter to a pointer (#2886).
   */
  private static callbackTypedefOf(
    use: TCallbackUse,
    symbolTable: IResolvedSymbols,
    context: IBinderContext,
  ): IFunctionPointerReading | null {
    // ADR-071's use says only that a function is a callback, not which typedef
    if (use.kind === "assignment") return null;
    if (use.kind === "initializer") {
      const function_ = CPointerParameter.functionPointedTo(
        use.typeName,
        symbolTable,
      );
      return function_ === null
        ? null
        : {
            function: function_,
            name: use.typeName,
            fromDeclarator: false,
          };
    }

    // Issue #895: an argument to a C function whose parameter at that
    // position is a function pointer typedef. A local, a scope member or a
    // global of the name hides the header's function (ADR-057), so the callee
    // is the header's only where the binder says so. A name the binder leaves
    // unbound is one that no header this file includes declares: a function is
    // wired to a type its own file can see, and to no other file's. 2.1 takes
    // an unbound name as a header's too (`CCallee`), to judge the call, and
    // rejects a call to a header's function its file does not include (E0422).
    const callee = WrittenBinding.of(
      use.callee.root,
      use.callee.name,
      use.callee.ops,
      use.callee.at,
      context,
    );
    if (callee.binding?.kind !== "foreign" || callee.ops.length > 0) {
      return null;
    }
    const cFunc = symbolTable.getCSymbol(callee.binding.name);
    if (cFunc?.kind !== "function" || !cFunc.parameters) return null;
    const param = cFunc.parameters[use.argIndex];
    if (!param) return null;
    return CPointerParameter.readingOf(param, symbolTable);
  }
}

export default CallbackCompatibility;
