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
 * The cnx side is the callback type's `_fp` typedef as 2.2 writes it:
 * `CallbackParameterShape` decides it and `CallbackTypedefFormatter` spells
 * it, for 2.2's typedef and for this comparison alike.
 *
 * A header parameter its lowering does not fully carry -- a pointer to a
 * function or to an array, a function-pointer or array typedef, an inner
 * array dimension that is not a literal, a typedef the run never saw declared
 * (a system header's `time_t`), C's unprototyped `f()` -- is "unknown", never
 * a mismatch. A cnx function is held to the same rule (`compareCnx`).
 */
import type ICallbackTypedefParameter from "../../../types/ICallbackTypedefParameter";
import type IFunctionSymbol from "../../../types/symbols/IFunctionSymbol";
import type ICFunctionSymbol from "../../../types/symbols/c/ICFunctionSymbol";
import type ICParameterInfo from "../../../types/symbols/c/ICParameterInfo";
import type TExpression from "../../../types/syntax/TExpression";
import CallbackParameterShape from "../../../utils/CallbackParameterShape";
import CallbackTypedefFormatter from "../../../utils/CallbackTypedefFormatter";
import CTypeIdentity from "../../../utils/CTypeIdentity";
import type TTypeMatch from "../../../utils/types/TTypeMatch";
import type ICallbackShapeFacts from "../../../utils/types/ICallbackShapeFacts";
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
    if (actual.isVariadic === true) return "mismatch";
    const returned = CCallbackSignature.sameReturn(
      expected,
      actual.type,
      context,
    );
    // C's `f()` declares no prototype: its parameters are not known
    if (actual.isUnprototyped === true && !context.program.cppMode()) {
      return returned === "mismatch" ? "mismatch" : "unknown";
    }
    return CCallbackSignature.compareParameters(
      expected,
      returned,
      actual.parameters ?? [],
      context,
    );
  }

  /**
   * A cnx function by the same rule, from its own `_fp` shape: C type
   * identity and every inner array dimension. The cnx type names, which tell
   * apart what C does not (`string<8>` and `string<16>`), are the caller's.
   */
  static compareCnx(
    expected: IFunctionSymbol,
    actual: IFunctionSymbol,
    context: IAnalysisContext,
  ): TTypeMatch {
    const facts = CCallbackSignature.facts(context);
    const isCppMode = context.program.cppMode();
    const actualParameters = CallbackParameterShape.parameters(
      actual.fullyQualifiedCName,
      actual,
      facts,
    ).map(
      (parameter, index): ICParameterInfo => ({
        name: "",
        type: CCallbackSignature.typedefText(parameter, isCppMode),
        isConst: false,
        isArray: parameter.isArray,
        arrayDimensions: (actual.parameters[index].arrayDimensions ?? []).map(
          String,
        ),
      }),
    );
    return CCallbackSignature.compareParameters(
      expected,
      CCallbackSignature.sameReturn(
        expected,
        CallbackParameterShape.returnType(actual, facts),
        context,
      ),
      actualParameters,
      context,
    );
  }

  private static facts(context: IAnalysisContext): ICallbackShapeFacts {
    return {
      program: context.program,
      symbols: context.symbols,
      symbolTable: context.symbolTable,
    };
  }

  private static sameReturn(
    expected: IFunctionSymbol,
    actualType: string,
    context: IAnalysisContext,
  ): TTypeMatch {
    return CTypeIdentity.same(
      CTypeIdentity.parse(
        CallbackParameterShape.returnType(
          expected,
          CCallbackSignature.facts(context),
        ),
        false,
        false,
      ),
      CTypeIdentity.parse(actualType, false, false),
      context,
    );
  }

  private static compareParameters(
    expected: IFunctionSymbol,
    returned: TTypeMatch,
    actualParameters: readonly ICParameterInfo[],
    context: IAnalysisContext,
  ): TTypeMatch {
    if (actualParameters.length !== expected.parameters.length) {
      return "mismatch";
    }
    const facts = CCallbackSignature.facts(context);
    const isCppMode = context.program.cppMode();
    const verdicts = [
      returned,
      ...CallbackParameterShape.parameters(
        expected.fullyQualifiedCName,
        expected,
        facts,
      ).map((parameter, index) =>
        CCallbackSignature.compareParameter(
          parameter,
          (expected.parameters[index].arrayDimensions ?? []).map(String),
          actualParameters[index],
          isCppMode,
          context,
        ),
      ),
    ];
    return CTypeIdentity.combined(verdicts);
  }

  private static compareParameter(
    parameter: Required<ICallbackTypedefParameter>,
    slotDimensions: readonly string[],
    cParameter: ICParameterInfo,
    isCppMode: boolean,
    context: IAnalysisContext,
  ): TTypeMatch {
    if (cParameter.isNestedDeclarator === true) return "unknown";
    // An array typedef's own `[N]` is not among the declarator's dimensions
    // (`const mac_t m[2]` is `const uint8_t (*)[6]`), so they cannot be
    // counted until the base resolves
    const element = CTypeIdentity.parse(
      cParameter.type,
      cParameter.isConst,
      false,
    );
    if (CTypeIdentity.resolve(element, context) === null) return "unknown";
    const dimensions = CCallbackSignature.innerDimensions(
      slotDimensions,
      (cParameter.arrayDimensions ?? []).map(String),
    );
    if (dimensions !== "match") return dimensions;
    return CTypeIdentity.same(
      CTypeIdentity.parse(
        CCallbackSignature.typedefText(parameter, isCppMode),
        false,
        parameter.isArray,
      ),
      CTypeIdentity.parse(
        cParameter.type,
        cParameter.isConst,
        cParameter.isArray,
        cParameter.isVolatile === true,
      ),
      context,
    );
  }

  /**
   * The typedef's own spelling of a parameter, unnamed and with its
   * dimensions apart: an array parameter is a pointer to its element.
   */
  private static typedefText(
    parameter: Required<ICallbackTypedefParameter>,
    isCppMode: boolean,
  ): string {
    return CallbackTypedefFormatter.formatParameterList(
      [{ ...parameter, name: "", arrayDims: "" }],
      isCppMode,
    );
  }

  /**
   * Every dimension of an array parameter but the first, which decays, is
   * part of its type: `uint8_t g[4][8]` is `const uint8_t (*)[8]`.
   */
  private static innerDimensions(
    slot: readonly string[],
    header: readonly string[],
  ): TTypeMatch {
    const slotInner = slot.slice(1);
    const headerInner = header.slice(1);
    if (slotInner.length !== headerInner.length) return "mismatch";
    let result: TTypeMatch = "match";
    slotInner.forEach((dimension, index) => {
      const other = headerInner[index].trim();
      if (dimension.trim() === other) return;
      if (/^\d+$/.test(dimension.trim()) && /^\d+$/.test(other)) {
        result = "mismatch";
      } else if (result === "match") {
        result = "unknown";
      }
    });
    return result;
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
