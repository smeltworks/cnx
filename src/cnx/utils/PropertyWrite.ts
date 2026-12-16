/**
 * #2079 (ADR-058): whether a chain passes through a property, and where.
 *
 * A chain written to that passes through one WRITES it, wherever the chain
 * ends: `p.type_bit_length <- 3` ends on it; `p.type_bit_length[0] <- true`
 * passes through it and is the same defect one op further along (#2079's own
 * failure mode -- exit 0, and a C the compiler rejects).
 *
 * Which step is a property is the typer's decision, recorded once per step
 * (#1760: a field spelled like a property is a field) -- this class only reads
 * it, never re-decides it. Spelling a property name somewhere in the chain is
 * the cheap gate in front: the rest need no typing. Steps and ops come back
 * aligned from the typer (#1668), so the entry names the op at the step's
 * index -- `start.ops`, not the source's, so a `this.` root cannot offset
 * the pairing.
 */

import LengthProperty from "./LengthProperty";
import OperandTyper from "./OperandTyper";
import PROPERTY_NAMES from "./constants/PROPERTY_NAMES";
import type IPropertyWrite from "../types/IPropertyWrite";
import type ITypingContext from "../types/ITypingContext";
import type TExpression from "../types/syntax/TExpression";

class PropertyWrite {
  /** Some member op of the chain spells a property name; the rest need no typing */
  public static spells(chain: TExpression): boolean {
    return (
      chain.kind === "postfix" &&
      chain.ops.some(
        (op) => op.kind === "member" && PROPERTY_NAMES.has(op.name),
      )
    );
  }

  /** Is the name a removed or deprecated length spelling (`byte_length` ..., `.length`)? */
  public static isRemovedName(property: string): boolean {
    return (
      property === "length" || LengthProperty.removedHelp(property) !== null
    );
  }

  /**
   * The step at which a WRITTEN chain is judged (#2079 review round 2): a
   * removed or deprecated name on the chain wins its OWN rejection over an
   * earlier current length -- ADR-058 says it keeps that rejection, "not
   * E0960's", so `x.memory_byte_length.byte_length <- 1` is told about `.byte_length`
   * and its replacement -- else the first step that resolves as a current
   * length property. A chain through only ADR-045's storage properties
   * (#2752's still-silent gap) answers null.
   */
  public static writtenTarget(
    chain: TExpression,
    context: ITypingContext,
  ): IPropertyWrite | null {
    if (!PropertyWrite.spells(chain)) return null;
    const typing = OperandTyper.chainOf(chain, context);
    let firstLength: IPropertyWrite | null = null;
    for (let i = 0; i < typing.steps.length; i++) {
      const step = typing.steps[i];
      if (step.property === null) continue;
      const entry = { op: typing.ops[i], step, property: step.property };
      if (PropertyWrite.isRemovedName(step.property)) return entry;
      if (firstLength === null && LengthProperty.parse(step.property) !== null)
        firstLength = entry;
    }
    return firstLength;
  }

  /** The LAST step, when the typer resolves it as a property -- the read position's question (#1760) */
  public static lastOf(
    chain: TExpression,
    context: ITypingContext,
  ): IPropertyWrite | null {
    if (!PropertyWrite.spells(chain)) return null;
    const typing = OperandTyper.chainOf(chain, context);
    const step = typing.steps.at(-1);
    const op = typing.ops.at(-1);
    if (step === undefined || op === undefined || step.property === null)
      return null;
    return { op, step, property: step.property };
  }

  /**
   * Does this pass's written-chain rule report about this chain (E0960, or
   * a removed name's E0886)? Checks that run in EARLIER stages -- the
   * compound shape check (E0857) and the operand check (E0807) -- defer on
   * such a target rather than leading with advice that cannot make a
   * read-only fact writable (#2079 review round 2: `x.memory_bit_length[0]
   * +<- true` reported E0807 on `true` and never reached the length rule).
   */
  public static reportedOnWrite(
    chain: TExpression,
    context: ITypingContext,
  ): boolean {
    return PropertyWrite.writtenTarget(chain, context) !== null;
  }
}

export default PropertyWrite;
