import type IForwardedParameter from "../../../types/IForwardedParameter";
import type IFunctionForwarding from "../../../types/IFunctionForwarding";
import type TFunctionMatch from "../../../types/TFunctionMatch";
import CTypeIdentity from "../../../utils/CTypeIdentity";
import ForeignTypeFacts from "../../../utils/ForeignTypeFacts";
import NamedParameter from "../../../utils/NamedParameter";
import OperandTyper from "../../../utils/OperandTyper";
import ReservedCnxName from "../../../utils/ReservedCnxName";
import TypedefChain from "../../../utils/TypedefChain";
import TypedefParamParser from "../../../utils/TypedefParamParser";
import type IFunctionPartComparison from "../../../utils/types/IFunctionPartComparison";
import type IFunctionPointerSpelling from "../../../utils/types/IFunctionPointerSpelling";
import type IAnalysisContext from "../types/IAnalysisContext";

/**
 * ADR-029: a function whose C type differs from its place's only in how a
 * number is spelled is of the place's type. `unsigned long millis(void)` is a
 * `u32 tickSource()` wherever `unsigned long` is 32 bits, as
 * `u32 now <- millis();` reads it there: cnx's types name a number by its
 * width and sign, and C's spellings of one width and sign hold the same
 * values.
 *
 * C still tells the two function types apart where the compiler makes
 * `uint32_t` an `unsigned int` (C11 6.2.7), so the function's name is not
 * written into the place: cnx writes a function of the type the place takes,
 * which calls it, and converts no pointer to a function (`IFunctionForwarding`).
 *
 * It stands in for an E0879 only where cnx can write that function: the value
 * names one function, every part C tells apart is one number in cnx, and each
 * parameter of the place can be declared under a name.
 *
 * cnx writes the call in that function, so it answers for each argument of
 * it. A part that is no number is passed on as it is, which is right only
 * where it is known to be the type the called function takes: a part the run
 * reads no type from, a pointer to a function spelled another way, leaves the
 * E0879 standing (#2294 is what reads it).
 */
class FunctionForwarding {
  /**
   * Whether the function type `value` is the one `place` takes, both read:
   * by C type identity, or by the function cnx writes between the two.
   * `calledAs` is the C name the value's function is called by; null for a
   * value that names no one function.
   */
  static judge(
    value: IFunctionPointerSpelling,
    calledAs: string | null,
    place: IFunctionPointerSpelling,
    context: IAnalysisContext,
  ): TFunctionMatch {
    const compared = CTypeIdentity.comparedFunctionTypes(place, value, context);
    const parts = compared.parts;
    if (compared.match !== "mismatch" || calledAs === null || parts === null) {
      return { signature: compared.match, forwarding: null };
    }
    const numbers = parts.map((part) =>
      FunctionForwarding.numberOf(part, context),
    );
    // Every part that is no number is passed on as it is
    const isPassedOnAsItIs = parts.every(
      (part, index) => numbers[index] !== null || part.match === "match",
    );
    const [result, ...taken] = parts;
    const parameters = FunctionForwarding.parametersOf(place.parameters, taken);
    if (!isPassedOnAsItIs || parameters === null) {
      return { signature: "mismatch", forwarding: null };
    }
    const forwarding: IFunctionForwarding = {
      name: ReservedCnxName.forwardingFunction(
        calledAs,
        numbers.filter((number) => number !== null),
      ),
      callee: calledAs,
      result: place.result,
      returnsValue: !TypedefChain.namesVoid(place.result, context.symbolTable),
      resultCast: result.match === "mismatch" ? result.one.type : null,
      parameters,
    };
    return { signature: "match", forwarding };
  }

  /**
   * The number the place takes in one part, as its compiler names it, where
   * the function's type has the same cnx number there; null for a part that
   * is no number in both, or is two
   */
  private static numberOf(
    part: IFunctionPartComparison,
    context: IAnalysisContext,
  ): string | null {
    const { one: taken, other: own } = part;
    if (taken.type === null || own.type === null) return null;
    const target = OperandTyper.target(context);
    const number = ForeignTypeFacts.numberTypeName(
      taken.type,
      context.symbolTable,
      target,
    );
    const isSame =
      number !== null &&
      number ===
        ForeignTypeFacts.numberTypeName(own.type, context.symbolTable, target);
    return isSame ? CTypeIdentity.numberNamed(taken.type, context) : null;
  }

  /**
   * Each parameter the place's list declares, under the name cnx gives it,
   * with the cast that passes it on where C tells its type from the called
   * function's; null where one of them cannot be named (`NamedParameter`).
   * `taken` is the list as it was compared: one that declares no parameter,
   * `(void)`, has no text to name.
   */
  private static parametersOf(
    list: string,
    taken: ReadonlyArray<IFunctionPartComparison>,
  ): IForwardedParameter[] | null {
    if (taken.length === 0) return [];
    const written = TypedefParamParser.split(list.trim().slice(1, -1));
    const parameters: IForwardedParameter[] = [];
    for (const [index, part] of taken.entries()) {
      const name = ReservedCnxName.forwardedParameter(index + 1);
      const declaration = NamedParameter.of(written[index], name);
      if (declaration === null) return null;
      parameters.push({
        name,
        declaration,
        castTo: part.match === "mismatch" ? part.other.type : null,
      });
    }
    return parameters;
  }
}

export default FunctionForwarding;
