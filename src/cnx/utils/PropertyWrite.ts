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

  /** The FIRST step the typer resolves as a property -- a written chain passes through it there (#2079) */
  public static through(
    chain: TExpression,
    context: ITypingContext,
  ): IPropertyWrite | null {
    if (!PropertyWrite.spells(chain)) return null;
    const typing = OperandTyper.chainOf(chain, context);
    for (let i = 0; i < typing.steps.length; i++) {
      const step = typing.steps[i];
      if (step.property !== null)
        return { op: typing.ops[i], step, property: step.property };
    }
    return null;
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
   * Does this target write through a LENGTH property? The length-write rule
   * (#2079's E0960) owns such a chain whole -- the compound shape check defers
   * to it rather than advice ("split the read from the write") that cannot
   * make a read-only fact writable (#2079 review).
   */
  public static isLengthWrite(
    target: TExpression,
    context: ITypingContext,
  ): boolean {
    const entry = PropertyWrite.through(target, context);
    return entry !== null && LengthProperty.parse(entry.property) !== null;
  }
}

export default PropertyWrite;
