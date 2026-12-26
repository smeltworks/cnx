import type IChainStep from "../types/IChainStep";
import type IBitmapFieldTarget from "../types/IBitmapFieldTarget";
import type IOperandType from "../types/IOperandType";
import type IAssignmentSyntax from "../types/syntax/IAssignmentSyntax";
import type IAtomicAccess from "../types/IAtomicAccess";
import type ITypingContext from "../types/ITypingContext";
import BitmapBacking from "./BitmapBacking";
import BitmapFieldStep from "./BitmapFieldStep";
import CNX_TO_C_TYPE_MAP from "./constants/TypeMappings";
import TYPE_WIDTH from "../types/TYPE_WIDTH";
import ForeignTypeFacts from "./ForeignTypeFacts";
import OperandTyper from "./OperandTyper";
import invariant from "./invariant";

/**
 * ADR-049: the one answer to "which `atomic` value does this write
 * read-modify-write", from the typer's chain, whatever spells the target
 * (#1179, #2200). A compound write modifies its target; a bit, a bit range or
 * a bitmap field written with `<-` modifies the value before that step.
 * The answer is what the value is accessed as (`IAtomicAccess`); null means
 * only that the value is not declared `atomic`. 2.2 plans the write's form
 * from it, and ADR-068's E0715 rejects it in a `for` header, so neither
 * decides it again (#2155 review). `written` is the target's type, the
 * destination 2.1's value walk stored for the assignment (#2722).
 */
class AtomicOwner {
  static ofWrite(
    site: IAssignmentSyntax,
    written: IOperandType | null,
    context: ITypingContext,
    bitmapField: IBitmapFieldTarget | null,
  ): IAtomicAccess | null {
    // A compound reads and writes its one location: on an atomic target,
    // ADR-049's read-modify-write. A store writes it, bit by bit or whole
    if (site.compound === null) {
      return AtomicOwner.ofBits(
        OperandTyper.chainOf(site.target, context).steps.at(-1),
        bitmapField,
        context,
      );
    }
    if (written === null || !AtomicOwner.isDeclaredAtomic(written)) {
      return null;
    }
    return AtomicOwner.accessOf(written, context);
  }

  /** The atomic value whose bits `step` -- or the bitmap field 2.2 planned it to write -- writes, or null */
  static ofBits(
    step: IChainStep | undefined,
    bitmapField: IBitmapFieldTarget | null,
    context: ITypingContext,
  ): IAtomicAccess | null {
    // #2251: a bit of a bitmap field is a bit of the bitmap
    const owner = step?.fieldBits
      ? step.fieldBits.storage
      : (step?.before ?? null);
    if (
      owner === null ||
      !BitmapFieldStep.writesBits(step, bitmapField) ||
      !AtomicOwner.isDeclaredAtomic(owner)
    ) {
      return null;
    }
    return AtomicOwner.accessOf(owner, context);
  }

  /**
   * ADR-049 Q4 (#1414): the atomic value a plain `<-` stores whole -- a
   * store that writes no bit, bit range or bitmap field of it -- or null.
   * Only a scalar is accessed whole: an atomic array, struct or string is
   * not one (#1888, #2267).
   */
  static ofStore(
    site: IAssignmentSyntax,
    written: IOperandType | null,
    context: ITypingContext,
    bitmapField: IBitmapFieldTarget | null,
  ): IAtomicAccess | null {
    if (site.compound !== null) return null;
    const step = OperandTyper.chainOf(site.target, context).steps.at(-1);
    if (BitmapFieldStep.writesBits(step, bitmapField)) return null;
    return AtomicOwner.ofValue(written, context);
  }

  /**
   * ADR-049 Q2/Q4 (#1414): the atomic value `t` is, when it is a whole
   * scalar value declared `atomic` -- what a load reads and a plain store
   * writes -- or null
   */
  static ofValue(
    t: IOperandType | null,
    context: ITypingContext,
  ): IAtomicAccess | null {
    if (t === null || !AtomicOwner.isDeclaredAtomic(t)) return null;
    if (t.dimensions.length > 0 || !AtomicOwner.isScalar(t)) return null;
    return AtomicOwner.accessOf(t, context);
  }

  /** A number, an enum or a whole bitmap: the values a word holds or does not */
  private static isScalar(t: IOperandType): boolean {
    return (
      t.bitmapTypeName !== null ||
      t.category === "enum" ||
      t.category === "signed" ||
      t.category === "unsigned" ||
      t.category === "floating"
    );
  }

  /**
   * What an atomic value of type `t` is accessed as: a bitmap as its backing
   * integer, an enum as its C type, a cnx type as itself, a C header type
   * by its declared C type -- `size_t` stays `size_t` even where the typer
   * names it `u32`, as `uint32_t` may be another C type (#2155 review 9)
   */
  private static accessOf(
    t: IOperandType,
    context: ITypingContext,
  ): IAtomicAccess {
    const bitmap = t.bitmapTypeName;
    if (bitmap !== null) {
      const backing = BitmapBacking.integerOf(
        bitmap,
        context.symbols.bitmapBackingType,
      );
      return {
        typeName: backing.typeName,
        cType: backing.cType,
        bits: TYPE_WIDTH[backing.typeName] ?? null,
      };
    }
    if (t.enumTypeName !== null) {
      // Q4: an enum is accessed as the integer the target's compiler makes it
      return {
        typeName: null,
        cType: t.enumTypeName,
        bits: context.program.enumBits(t.enumTypeName),
      };
    }
    const named =
      t.typeName === null ? undefined : CNX_TO_C_TYPE_MAP[t.typeName];
    if (t.typeName !== null && named !== undefined) {
      return {
        typeName: t.typeName,
        cType: t.cType ?? named,
        bits: t.bitWidth ?? TYPE_WIDTH[t.typeName] ?? null,
      };
    }
    invariant(
      t.cType !== null,
      `an atomic value has a C type to be accessed as ('${t.typeName}')`,
    );
    return {
      typeName: null,
      cType: t.cType,
      bits: t.bitWidth ?? ForeignTypeFacts.leastBits(t.cType),
    };
  }

  /** Declared `atomic`, by the declaration the value binds to */
  static isDeclaredAtomic(t: IOperandType | null): boolean {
    const binding = t?.binding;
    if (binding?.kind === "local") return binding.declaration.isAtomic;
    if (binding?.kind === "variable") return binding.symbol.isAtomic;
    return false;
  }
}

export default AtomicOwner;
