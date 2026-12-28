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
import ParameterByValue from "../../utils/ParameterByValue";
import ReturnBuffer from "../../utils/ReturnBuffer";
import SymbolTypeResolver from "../../utils/TypeResolver";
import TypedefParamParser from "../../utils/TypedefParamParser";
import WrittenBinding from "../../utils/WrittenBinding";
import type IBinderContext from "../../types/IBinderContext";
import type ICallbackWiring from "../../types/ICallbackWiring";
import type IResolvedSymbols from "../../types/IResolvedSymbols";
import type IFileSymbols from "../../types/IFileSymbols";
import type IFunctionSymbol from "../../types/symbols/IFunctionSymbol";
import type TCallbackUse from "../../types/TCallbackUse";
import type IProgramCallbacks from "./types/IProgramCallbacks";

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
  ): IProgramCallbacks {
    // In declaration order and source order: a later use of a function wins
    // the typedef an earlier one recorded.
    const wirings = new Map<string, ICallbackWiring>();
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
        const typedef = CallbackCompatibility.callbackTypedefOf(
          use,
          symbolTable,
          context,
        );
        if (typedef !== null) {
          wirings.set(
            declared.fullyQualifiedCName,
            CallbackCompatibility.wiring(declared, typedef, symbolTable),
          );
        }
      }
    }
    return { wirings, used };
  }

  /** How the callback typedef a function is wired to takes its parameters */
  private static wiring(
    declared: IFunctionSymbol,
    typedef: string,
    symbolTable: IResolvedSymbols,
  ): ICallbackWiring {
    const type = CPointerParameter.functionPointedTo(typedef, symbolTable);
    const takes =
      type === null ? [] : TypedefParamParser.parameterTypes(type.parameters);
    return {
      name: typedef,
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
   * The name of the C function-pointer typedef a use assigns its function to,
   * or null when the use is not a callback position.
   */
  private static callbackTypedefOf(
    use: TCallbackUse,
    symbolTable: IResolvedSymbols,
    context: IBinderContext,
  ): string | null {
    // ADR-071's use says only that a function is a callback, not which typedef
    if (use.kind === "assignment") return null;
    if (use.kind === "initializer") {
      return CallbackCompatibility.functionPointerTypedef(
        use.typeName,
        symbolTable,
      );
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
    return CallbackCompatibility.functionPointerTypedef(
      param.type,
      symbolTable,
    );
  }

  /**
   * `type` when it is a pointer to a function, by the reading `wiring` takes
   * the parameters from (`CPointerParameter.functionPointedTo`), so a type is
   * a callback's exactly where its parameters can be read. It follows a
   * typedef of a function pointer; a pointer to a typedef of a function type
   * (`typedef void log_fn(char *);` taken as `log_fn *`), which a parameter
   * spells; and a typedef of that pointer (`typedef log_fn *log_ref;`), which
   * a parameter or a variable names (#1601). A pointer a parameter spells
   * with no typedef, `void (*handler)(char *)`, is not read here: 1.3 records
   * that parameter's type as the function's result, `void`.
   */
  private static functionPointerTypedef(
    type: string,
    symbolTable: IResolvedSymbols,
  ): string | null {
    return CPointerParameter.functionPointedTo(type, symbolTable) === null
      ? null
      : type;
  }
}

export default CallbackCompatibility;
