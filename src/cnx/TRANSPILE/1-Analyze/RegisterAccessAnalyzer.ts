/**
 * ADR-004 register access modifiers: E0870, E0871, E0872 (ADR-072 Part 2
 * extends E0872 to `w0c`).
 *
 * #1322. Four throws in `output/` -- `MemberAccessValidator` for a read of a
 * `wo` member, `AssignmentValidator` for a write to an `ro` member, and two in
 * `AssignmentHandlerUtils` for a zero assigned to a write-1 bit -- reaching the
 * user as `1:0`, across three fixtures that assert that position.
 *
 * ## One chain reader, five spellings
 *
 * A register member is reached as `R.M`, `this.R.M`, `global.R.M`, `S.R.M`
 * or `global.S.R.M`. Codegen resolved that chain separately on the read path
 * (`PostfixExpressionGenerator`), the whole-member write path
 * (`AssignmentValidator`, which keyed on the FIRST two identifiers) and the bit
 * write path (`RegisterHandlers`, which prefixed the scope). The three
 * disagreed, and the gaps were holes -- all probed before this existed:
 *
 * - `this.R.ST <- 1`, `Board.R.ST <- 1` from `main`, `global.Board.R.ST <- 1`
 *   and `this.R.ST[3] <- true` on an `ro` member of a SCOPED register were
 *   accepted. The emitted C assigns through a `volatile uint32_t const *`
 *   macro, which the C compiler rejects; cnx said nothing.
 * - `R.SET +<- 1` on a `wo` member was accepted and emitted `R__SET += 1`,
 *   a read of a write-only register. A compound operator reads its target.
 * - `R.SET[3] <- 0x0`, `<- 0b0`, `<- 00` and `<- OFF` with `const u32 OFF <- 0`
 *   were accepted and emitted `R__SET = (1U << 3)` -- the zero the author wrote
 *   to clear a bit SET it, because the check compared the generated text
 *   against the two spellings `"false"` and `"0"`.
 *
 * Here all three read the typer's chain (#2027, review of #2155): E0870 and
 * E0871 the step that names a register member, E0872 the step that writes a
 * bit, a bit range or a bitmap field of one. That is the fact the renderer
 * writes with, so a rule and the C it guards cannot disagree on the member,
 * whatever spells it -- a second resolver of the spelling, which these rules
 * had, was free to. The zero rule evaluates the value as a constant rather
 * than reading its spelling.
 *
 * ## What is reproduced, not closed
 *
 * `R.SET <- 0` -- a zero written to the WHOLE `wo` member -- is accepted, as it
 * was. A write-only data or command register takes zero as a value; only the
 * bit forms mean "clear", and only those are rejected. `w1c`/`w1s` members
 * read freely (a status register is read, and written with 1s to clear), and
 * their bits reject zero. A `w0c` member is the mirror (ADR-072 Part 2): it
 * reads freely, its whole-member write is a plain store, and its bits reject
 * a value with every bit written 1.
 */

import type ISourceSite from "../../types/ISourceSite";
import BindingSite from "../../utils/BindingSite";
import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import ProgramAccesses from "../../utils/ProgramAccesses";
import type IValuePositions from "../../types/IValuePositions";
import type IAssignmentSyntax from "../../types/syntax/IAssignmentSyntax";
import type TExpression from "../../types/syntax/TExpression";
import IRegisterMember from "./types/IRegisterMember";
import IRegisterAccessError from "./types/IRegisterAccessError";
import ConstantExpression from "./helpers/ConstantExpression";
import RegisterAccessMode from "../../utils/RegisterAccessMode";
import BitmapFieldStep from "../../utils/BitmapFieldStep";
import SubscriptWidth from "../../utils/SubscriptWidth";
import AssignmentTarget from "../../utils/AssignmentTarget";
import OperandTyper from "../../utils/OperandTyper";
import type IAnalysisContext from "./types/IAnalysisContext";
import SourceOrder from "../../utils/SourceOrder";

class RegisterAccessCheck {
  private readonly found: IRegisterAccessError[] = [];

  public constructor(
    private readonly context: IAnalysisContext,
    private readonly widths: ReadonlyMap<TExpression, number>,
  ) {}

  public errors(): IRegisterAccessError[] {
    return this.found;
  }

  // --- The two positions --------------------------------------------------

  /** Every postfix expression is a read: targets are `assignmentTarget`. */
  public checkExpression(expr: TExpression): void {
    const found = this.memberOf(expr);
    if (found === null) return;
    this.reportRead(found, expr);
  }

  /** A write, in a statement or a `for` header (#1726) */
  public checkSite(site: IAssignmentSyntax): void {
    const target = site.target;
    if (site.compound === null) this.checkIgnoredBits(site);
    const found = this.memberOf(target);
    if (found === null) return;
    if (found.access === "ro") {
      this.found.push({
        code: "E0871",
        span: target.span,
        message: `cannot assign to read-only register member '${found.member}' (${found.spelling} has 'ro' access modifier)`,
        helpText:
          "An `ro` register member is hardware that cannot be written (ADR-004); the generated C declares it `const`. Write the register's own writable member, or change the declaration if the hardware allows writes.",
        declaredAt: this.declarationOf(found.register, found.key),
      });
      return;
    }
    if (site.compound !== null) {
      // `R.SET +<- 1` reads SET to compute the new value (ADR-024). The
      // operation holds the target's own node, which 2.1 placed as the
      // write's, so the write site reports the read
      this.reportRead(found, target);
    }
  }

  /**
   * E0872: a bit, a bit range or a bitmap field of a register member written
   * with the one value its hardware ignores -- zero on a write-1 member
   * (#2027), every bit 1 on a `w0c` one (ADR-072 Part 2). The typer's last
   * step says what is written and which member it belongs to; the member's
   * access mode says which value is ignored.
   */
  private checkIgnoredBits(site: IAssignmentSyntax): void {
    const step = OperandTyper.chainOf(site.target, this.context).steps.at(-1);
    const member = step?.beforeRegisterMember ?? null;
    if (step === undefined || member === null) return;
    const field = BitmapFieldStep.fieldOf(
      step,
      this.context.symbols.bitmapFields,
    );
    // A bitmap-typed register member's subscript is rejected as `bitmap` by
    // the classifier (E0883 owns it later); E0872 still judges its ignored
    // value, as for a register integer's bit write.
    const bitmapRegisterBit = step.subscriptRejection === "bitmap";
    if (!BitmapFieldStep.writesBits(step, field) && !bitmapRegisterBit) return;
    const access = this.context.symbols.registerMemberAccess.get(member);
    const ignored = RegisterAccessMode.ignoredBit(access);
    if (ignored === null) return;
    // Exact: a u64 constant past 2^53 is judged bit for bit (third review
    // of #2604)
    const value = ConstantExpression.exactValueAt(site.value, this.context);
    // The width 2.1 folded once and stored (third review of #2604)
    const width = SubscriptWidth.written(
      field,
      AssignmentTarget.parts(site.target).ops.at(-1),
      this.widths,
    );
    if (value === null) return;
    // A width known only at run time is judged over the member's storage
    const storageWidth = BitmapFieldStep.storageWidth(step);
    if (
      !RegisterAccessMode.isIgnoredValue(ignored, value, width, storageWidth)
    ) {
      return;
    }
    const single =
      BitmapFieldStep.writesOneBit(step, field) ||
      (bitmapRegisterBit && width === 1);
    // The bits judged: the written ones, or the member's over a runtime width
    const judged = width ?? storageWidth;
    const stored =
      single || judged === null
        ? null
        : RegisterAccessMode.storedBits(value, judged);
    let wording: { message: string; helpText: string };
    if (stored !== null && judged !== null && stored !== value) {
      wording = RegisterAccessCheck.storedWording(ignored, {
        value: site.value.written,
        stored,
        bits:
          width === null
            ? `the member's ${judged} bits, at any width`
            : `the ${judged} written bits`,
        target: site.target.written,
      });
    } else if (ignored === 0) {
      wording = RegisterAccessCheck.writeOneWording(
        single,
        site.target.written,
      );
    } else {
      wording = RegisterAccessCheck.writeZeroWording(
        single,
        site.target.written,
      );
    }
    this.found.push({
      code: "E0872",
      span: site.target.span,
      ...wording,
      declaredAt: this.declarationOf(step.beforeRegister, member),
    });
  }

  /**
   * E0872 on a constant whose stored bits differ from it: only the written
   * bits are stored, and every one of them is the bit the hardware ignores
   * (`IC[0, 4] <- 0x10` stores 0, `Z[0, 4] <- ~0` stores 0xF). Over a width
   * known only at run time it is judged across the member, so `C8[0, w] <-
   * 0x100` stores 0 at any width. The wording says so, where "assign 0" would
   * misquote the program (third review of
   * #2604).
   */
  private static storedWording(
    ignored: 0 | 1,
    write: {
      readonly value: string;
      readonly stored: bigint;
      /** Which bits, in words: the written ones, or the member's */
      readonly bits: string;
      readonly target: string;
    },
  ): { message: string; helpText: string } {
    const stored =
      write.stored === 0n
        ? "0"
        : `0x${write.stored.toString(16).toUpperCase()}`;
    const stores = `${write.value} stores ${stored} in ${write.bits}`;
    return ignored === 0
      ? {
          message: `Cannot assign ${write.value} to write-only register bits ${write.target}: ${stores}, which the hardware ignores`,
          helpText:
            "Only the written bits of a value are stored, and here each one is 0, which a write-1 register (`wo`, `w1s`, `w1c`) ignores, so this write changes nothing. Write a 1 to each bit to set or clear it; use the corresponding CLEAR register to clear bits.",
        }
      : {
          message: `Cannot assign ${write.value} to write-0-to-clear register bits ${write.target}: ${stores}, every bit 1, which the hardware ignores`,
          helpText:
            "Only the written bits of a value are stored, and here each one is 1, which a `w0c` register ignores (ADR-072 Part 2), so this write changes nothing. Write `false` (0) to each flag to clear; a flag that must stay set is left alone by not writing it.",
        };
  }

  /** E0872 on a `wo`, `w1s` or `w1c` member: a zero */
  private static writeOneWording(
    single: boolean,
    written: string,
  ): { message: string; helpText: string } {
    return {
      message: `Cannot assign ${single ? "false" : "0"} to write-only register ${single ? "bit" : "bits"} ${written}`,
      helpText:
        "Writing 0 to a write-1 register (`wo`, `w1s`, `w1c`) does not clear the bit -- the hardware ignores zeros, and a spelled-out zero (`0x0`, a const) would have SET it. Use the corresponding CLEAR register to clear bits.",
    };
  }

  /** E0872 on a `w0c` member: every bit written a 1 (ADR-072 Part 2) */
  private static writeZeroWording(
    single: boolean,
    written: string,
  ): { message: string; helpText: string } {
    return {
      message: `Cannot assign ${single ? "true (any nonzero value)" : "a value with every bit 1"} to write-0-to-clear register ${single ? "bit" : "bits"} ${written}`,
      helpText:
        "A `w0c` register bit is cleared by writing 0, and the hardware ignores a 1 (ADR-072 Part 2), so this write changes nothing. Write `false` (0) to each flag to clear; a flag that must stay set is left alone by not writing it.",
    };
  }

  // --- Resolution ---------------------------------------------------------

  /**
   * The register member a chain names: the typer's step that reads it. Its
   * spelling, for the message, is the chain's names up to that step -- a
   * register member is reached only through `.name` steps.
   */
  private memberOf(chain: TExpression): IRegisterMember | null {
    if (chain.kind !== "postfix") return null;
    const steps = OperandTyper.chainOf(chain, this.context).steps;
    const at = steps.findIndex((step) => step.registerMember !== null);
    if (at === -1) return null;
    const step = steps[at];
    const key = step.registerMember;
    const member = step.member;
    const access =
      key === null
        ? undefined
        : this.context.symbols.registerMemberAccess.get(key);
    if (key === null || member === null || access === undefined) return null;
    const root = chain.primary.kind === "root" ? `${chain.primary.root}.` : "";
    const names = [
      ...(chain.primary.kind === "identifier" ? [chain.primary.name] : []),
      ...chain.ops.map((op) => (op.kind === "member" ? op.name : "")),
    ];
    // Step `at` reads names[at + 1]: the head (or a root's first `.name`) is
    // what step 0 applies to
    return {
      key,
      register: step.register ?? "",
      access,
      member,
      spelling: root + names.slice(0, at + 2).join("."),
    };
  }

  // --- Reporting ----------------------------------------------------------

  /** #1402: where the register member a diagnostic is about is declared */
  private declarationOf(
    register: string | null,
    key: string,
  ): ISourceSite | undefined {
    const owner =
      register === null
        ? undefined
        : this.context.program.symbolByCName(register);
    if (owner?.kind !== "register") return undefined;
    const symbol = [...owner.members.values()].find(
      (candidate) => candidate.fullyQualifiedCName === key,
    );
    return symbol ? BindingSite.ofSymbol(symbol) : undefined;
  }

  private reportRead(found: IRegisterMember, at: TExpression): void {
    if (found.access !== "wo") return;
    this.found.push({
      code: "E0870",
      span: at.span,
      message: `cannot read from write-only register member '${found.member}' (${found.spelling} has 'wo' access modifier)`,
      helpText:
        "A `wo` register member is hardware that returns nothing meaningful when read (ADR-004). Read the register's own readable member, or keep a shadow copy of what was written.",
      declaredAt: this.declarationOf(found.register, found.key),
    });
  }
}

class RegisterAccessAnalyzer {
  /** #1456: handed in rather than read off shared state. */
  constructor(private readonly context: IAnalysisContext) {}

  /** #1991: reads 1.2's syntax, not the parse tree */
  public analyze(
    program: IProgramSyntax,
    valuePositions: IValuePositions,
    widths: ReadonlyMap<TExpression, number>,
  ): IRegisterAccessError[] {
    const check = new RegisterAccessCheck(this.context, widths);
    ProgramAccesses.checkReadsAndWrites(program, valuePositions, check);
    return check.errors().sort(SourceOrder.bySpan);
  }
}

export default RegisterAccessAnalyzer;
