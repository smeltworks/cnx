/**
 * #1619, ADR-029: whether a function a C header declares matches a cnx
 * callback type, by C type identity under the run's own header compiler.
 *
 * `unsigned long millis(void)` matches `u32 tickSource()` where the compiler
 * makes `uint32_t` an `unsigned long` (arm-none-eabi-gcc, avr-gcc), and does
 * not where it makes it an `unsigned int` (x86-64 gcc): two C types of one
 * width are still two types (C11 6.2.7), and a call through a pointer of the
 * other is undefined (C11 6.3.2.3p8).
 *
 * The cnx side is the function type the callback type's `_fp` typedef points
 * to, as 2.2 writes it (`CallbackParameterShape.functionType`), and the C side
 * the function's type as its header writes it. `CTypeIdentity` compares the
 * two, as it compares any two C function types (#2786).
 *
 * A header parameter cnx reads no type from -- a pointer to a function, a
 * function-pointer or array typedef, an inner array size that is not a
 * literal, a typedef the run never saw declared (a system header's `time_t`),
 * C's unprototyped `f()` -- is "unknown", never a mismatch. A cnx function is
 * held to the same rule (`compareCnx`).
 */
import type IFunctionSymbol from "../../../types/symbols/IFunctionSymbol";
import type ICFunctionSymbol from "../../../types/symbols/c/ICFunctionSymbol";
import type TExpression from "../../../types/syntax/TExpression";
import CallbackParameterShape from "../../../utils/CallbackParameterShape";
import CTypeIdentity from "../../../utils/CTypeIdentity";
import FunctionPointerSpelling from "../../../utils/FunctionPointerSpelling";
import type IFunctionPointerSpelling from "../../../utils/types/IFunctionPointerSpelling";
import type TTypeMatch from "../../../utils/types/TTypeMatch";
import type IAnalysisContext from "../types/IAnalysisContext";

class CCallbackSignature {
  /**
   * The C function a callback value names: a bare name, or `global.name`,
   * that binds to nothing of cnx's own and that a C header declares.
   */
  static foreignFunction(
    value: TExpression,
    context: IAnalysisContext,
  ): ICFunctionSymbol | null {
    const named = CCallbackSignature.namedValue(value);
    if (named === null) return null;
    const binding = context.program.bindValue(
      context.sourceFile,
      named.root,
      named.name,
      value.span,
    );
    if (binding?.kind !== "foreign") return null;
    const symbol = context.symbolTable
      .getCOverloads(named.name)
      .find((candidate) => candidate.kind === "function");
    return symbol?.kind === "function" ? symbol : null;
  }

  /** A definite mismatch anywhere wins; otherwise any unknown part is unknown */
  static compare(
    expected: IFunctionSymbol,
    actual: ICFunctionSymbol,
    context: IAnalysisContext,
  ): TTypeMatch {
    const actualType = FunctionPointerSpelling.ofCFunction(actual);
    return actualType === null
      ? "unknown"
      : CTypeIdentity.sameFunctionType(
          CCallbackSignature.functionType(expected, context),
          actualType,
          context,
        );
  }

  /**
   * A cnx function by the same rule, from its own `_fp` typedef: C type
   * identity and every inner array size. The cnx type names, which tell
   * apart what C does not (`string<8>` and `string<16>`), are the caller's.
   */
  static compareCnx(
    expected: IFunctionSymbol,
    actual: IFunctionSymbol,
    context: IAnalysisContext,
  ): TTypeMatch {
    return CTypeIdentity.sameFunctionType(
      CCallbackSignature.functionType(expected, context),
      CCallbackSignature.functionType(actual, context),
      context,
    );
  }

  private static functionType(
    symbol: IFunctionSymbol,
    context: IAnalysisContext,
  ): IFunctionPointerSpelling {
    return CallbackParameterShape.functionType(
      symbol,
      {
        program: context.program,
        symbols: context.symbols,
        symbolTable: context.symbolTable,
      },
      context.program.cppMode(),
    );
  }

  private static namedValue(
    value: TExpression,
  ): { root: "global" | null; name: string } | null {
    if (value.kind === "identifier") return { root: null, name: value.name };
    if (
      value.kind === "postfix" &&
      value.primary.kind === "root" &&
      value.primary.root === "global" &&
      value.ops.length === 1 &&
      value.ops[0].kind === "member"
    ) {
      return { root: "global", name: value.ops[0].name };
    }
    return null;
  }
}

export default CCallbackSignature;
