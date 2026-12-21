/**
 * E0857: a compound operator needs a whole storage location.
 *
 * `+<-` and friends are read-modify-write. cnx implements them where the
 * target names one location it can read and write back, and rejects them on a
 * bit index, a bit range, a slice, a bitmap field, a string or a whole array.
 *
 * #1322. This was the audit's largest duplicate group: **six** throws with four
 * message variants, across `AccessPatternHandlers`, `BitAccessHandlers`,
 * `AssignmentHandlerUtils`, `BitmapHandlers`, `StringHandlers` and
 * `ArrayHandlers` -- and `validateNotCompound` was defined twice, verbatim, in
 * two of them. Six sites deciding one thing, which is the shape CLAUDE.md calls
 * the project's worst anti-pattern.
 *
 * ## Why it is a 2.1 rule and not a syntactic one
 *
 * `arr[0] +<- 2` is accepted; `flags[0] +<- 1` is rejected. Same production.
 * What differs is whether the base was declared as an array -- on a scalar, a
 * subscript is a BIT index (ADR-007), and a bit is not a location the compound
 * lowering can write back to.
 *
 * That is why this family could not move before `IDeclaredVar.dimensions`
 * existed: the only place that knew `flags` was scalar and `arr` was not, was
 * codegen's type registry, which is populated after the analyzers run.
 *
 * A two-expression subscript needs no such lookup -- a range or a slice is not
 * one location whatever the base -- so the array-ness question is asked only
 * where it decides something.
 */

import BindingSite from "../../utils/BindingSite";
import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import type IAssignmentSyntax from "../../types/syntax/IAssignmentSyntax";
import type TExpression from "../../types/syntax/TExpression";
import StatementNodes from "../../utils/StatementNodes";
import OperandTyper from "../../utils/OperandTyper";
import BitmapFieldStep from "../../utils/BitmapFieldStep";
import PropertyWrite from "../../utils/PropertyWrite";
import ICompoundAssignmentError from "./types/ICompoundAssignmentError";
import type IAnalysisContext from "./types/IAnalysisContext";
import ValuePositions from "./helpers/ValuePositions";
import type IValuePositions from "../../types/IValuePositions";
import type IValueSite from "../../types/IValueSite";
import type IOperandType from "../../types/IOperandType";

/** What made a target unusable, in words the message can name. */
type TRejection =
  | "bit index"
  | "bit range or slice"
  | "bitmap field"
  | "bit-field"
  | "string"
  | "whole array";

class CompoundAssignmentCheck {
  private readonly found: ICompoundAssignmentError[] = [];

  public constructor(
    private readonly context: IAnalysisContext,
    private readonly sites: ReadonlyMap<TExpression, IValueSite>,
  ) {}

  public errors(): ICompoundAssignmentError[] {
    return this.found;
  }

  /** A compound assignment, in a statement or a `for` header (#1726) */
  public checkSite(site: IAssignmentSyntax): void {
    // ADR-007, ADR-035: a compound reads and writes one storage location,
    // which is a rule about its target; its value is judged as any value is
    if (site.compound === null) return;

    const reason = CompoundAssignmentCheck.rejectionFor(
      site.target,
      ValuePositions.assignedTo(this.sites, site),
      this.context,
    );
    if (reason === null) return;

    this.found.push({
      code: "E0857",
      span: site.span,
      declaredAt: BindingSite.ofChain(site.target, this.context),
      message: `Compound assignment operators are not supported on a ${reason}`,
      helpText:
        "A compound operator reads, modifies and writes back one storage location. Write the read and the write out separately.",
    });
  }

  /**
   * Why this target cannot take a compound operator, or null.
   *
   * Each subscript is what the one operand typer classified it as, against
   * the shape of what it indexes (#1668). That is what makes
   * `bytes.data[0] +<- 5` legal while `flags[0] +<- 1` is not: the first
   * indexes a struct field declared an array, the second a scalar, which is a
   * bit index (ADR-007). A shape the typer cannot establish is array access,
   * and never rejects: a name this pass cannot resolve is another
   * diagnostic's to report, not this one's to guess at.
   */
  public static rejectionFor(
    target: TExpression,
    written: IOperandType | null,
    context: IAnalysisContext,
  ): TRejection | null {
    // #2079 review (round 2): a chain this pass's written-chain rule reports
    // on -- through a current length (E0977) or a removed or deprecated name
    // (E0886) -- is that rule's whole position: "write the read and the
    // write out separately" cannot make a read-only fact writable, and
    // reporting here first would also mask E0886's replacement advice. One
    // decision, one owner: this check defers on PropertyWrite.reportedOnWrite.
    if (PropertyWrite.reportedOnWrite(target, context)) return null;
    // A range or a slice is never one storage location, whatever it
    // indexes, so this needs no resolved shape.
    const typing = OperandTyper.chainOf(target, context);
    const oneBit = (step: (typeof typing.steps)[number]): boolean =>
      BitmapFieldStep.writesOneBit(step, null);
    if (
      typing.steps.some(
        (step) =>
          step.subscript === "array_slice" ||
          (step.subscript === "bit_range" && !oneBit(step)),
      )
    ) {
      return "bit range or slice";
    }
    // #2193: a whole array is no one location either; C has no array
    // assignment, and a list is given to one with `<-` alone (ADR-035)
    if (OperandTyper.wholeArrayDimensions(target, context).length > 0) {
      return "whole array";
    }
    if (typing.steps.some((step) => step.subscript === "bit_range")) {
      return "bit index";
    }
    // #2159: a bitmap field is a bit or a run of bits of its backing value, as
    // a bit index is (ADR-007), whatever spells its prefix. ADR-034 now gives
    // every field but an enum-typed one compound assignment; #2592 lifts this.
    // A field typed by an enum reads as the enum, so its compound is the
    // operand rule's E0925 (ADR-034, #2583), which runs after this one
    if ((typing.steps.at(-1)?.enumField ?? null) !== null) return null;
    if (
      BitmapFieldStep.fieldOf(
        typing.steps.at(-1),
        context.symbols.bitmapFields,
      ) !== null
    ) {
      return "bitmap field";
    }
    // A C header struct's bit-field takes a bitmap field's rules (ADR-072
    // ruling 19): a clamp at its C type's maximum would still be cut to its
    // declared width
    if (typing.endsOnBitField) return "bit-field";
    // The chain may END on a string -- `config.name +<- " suffix"` where
    // `name` is a `string<32>` field. A string is a buffer copied by
    // `cnx_string_copy`, not a value `+` can be applied to, wherever it is reached
    // from.
    // `written` is the target's type as 2.1's walk settled it (#2722)
    return OperandTyper.isScalarString(written) ? "string" : null;
  }
}

class CompoundAssignmentAnalyzer {
  /** #1456: handed in rather than read off shared state. */
  constructor(private readonly context: IAnalysisContext) {}

  /**
   * Whether a more useful rejection of this target's compound assignment
   * exists elsewhere in this pass, so the operand analyzer (Rule 10.1, an
   * earlier stage) does not report the same site: E0857 for its shape (#1191)
   * and -- #2079 review round 2 -- the written-chain rule's E0977/E0886. An
   * operand complaint (`x.memory_bit_length[0] +<- true` gave E0807 on
   * `true`) cannot make a read-only fact writable, so it must not be the
   * file's only diagnostic.
   */
  static rejectsTarget(
    target: TExpression,
    written: IOperandType | null,
    context: IAnalysisContext,
  ): boolean {
    return (
      CompoundAssignmentCheck.rejectionFor(target, written, context) !== null ||
      PropertyWrite.reportedOnWrite(target, context)
    );
  }

  /** #1991: reads 1.2's syntax, not the parse tree */
  public analyze(
    program: IProgramSyntax,
    positions: IValuePositions,
  ): ICompoundAssignmentError[] {
    const check = new CompoundAssignmentCheck(this.context, positions.sites);
    for (const member of program.members) {
      for (const site of StatementNodes.assignments(member.declaration)) {
        check.checkSite(site);
      }
    }
    return check.errors();
  }
}

export default CompoundAssignmentAnalyzer;
