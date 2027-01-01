import type IFunctionForwarding from "../../types/IFunctionForwarding";
import WrittenCTypes from "../../utils/WrittenCTypes";

/**
 * ADR-029: the C types a system header declares that a forwarding function
 * spells (`IFunctionForwarding`). The function repeats the place's types as
 * a header wrote them, so they are read out of that text (`WrittenCTypes`):
 * what writes the function includes the header of each.
 */
class ForwardingFunctionTypes {
  /** The ones its declaration spells: its result and each parameter */
  static declared(forwarding: IFunctionForwarding): ReadonlySet<string> {
    return WrittenCTypes.of(
      [
        forwarding.result,
        ...forwarding.parameters.map((parameter) => parameter.declaration),
      ].join("\n"),
    );
  }

  /** The ones its definition spells: the declaration's, and each cast's */
  static defined(forwarding: IFunctionForwarding): ReadonlySet<string> {
    const casts = forwarding.parameters.map(
      (parameter) => parameter.castTo ?? "",
    );
    return new Set([
      ...ForwardingFunctionTypes.declared(forwarding),
      ...WrittenCTypes.of(casts.join("\n")),
    ]);
  }
}

export default ForwardingFunctionTypes;
