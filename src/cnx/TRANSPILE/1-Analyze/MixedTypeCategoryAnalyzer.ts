/**
 * Mixed Type Category Analyzer
 *
 * Detects operators whose two operands have different essential type
 * categories at compile time: signed, unsigned, floating, and -- per MISRA
 * C:2012 Rule 10.4, for cnx and header types alike (#1668, ruling 2) --
 * character, Boolean, and each named enum as a category of its own.
 *
 * MISRA C:2012 Rule 10.4: "Both operands of an operator in which the usual
 * arithmetic conversions are performed shall have the same essential type
 * category." Combining a signed and an unsigned value (e.g. `u32 + i32`) relies
 * on C's usual arithmetic conversions, whose result can be surprising (ADR-024).
 *
 * To combine a signed and an unsigned value, the developer reinterprets one
 * operand's bits to the other's category with bit indexing (ADR-007), e.g.
 * `a + b[0, 32]`, making the conversion explicit. To combine an integer and a
 * floating value, the developer casts the integer, e.g. `(f32)i * k` (#1668).
 *
 * UNSUFFIXED integer literals are exempt: such a literal has no fixed
 * essential category — it is contextually typed to the other operand
 * (ADR-052), so `a + 5` and `k * 3` are fine. A suffixed literal has its
 * suffix's category (#1668, R2): `a + 5i32` is signed against unsigned. A
 * float literal is NOT exempt: no integer operand can adopt it, so `i * 2.5`
 * is floating against unsigned. MISRA's one exception is kept: `+` and `+<-`
 * may combine a character with a signed or unsigned operand. The rule fires
 * only when BOTH operands resolve to a category, and the two differ.
 *
 * Compound assignments (`+<-`, `*<-`, ...) are the same operators, so the
 * target and the value are compared the same way (#1668). `y *<- 2.5` is
 * `y <- y * 2.5`; checking only the binary form rejected the second spelling
 * and accepted the first.
 *
 * Each operand is typed by the one operand typer (#1668), which binds a name
 * through Program's lexical frames -- so a same-named variable of a different
 * category in another function or a nested block never poisons the lookup
 * (Issue #1085 review) -- and types every shape of operand: fields, elements,
 * calls, casts, C and C++ operands. This analyzer applies Rule 10.4's policy
 * to the facts (`EssentialCategory`); the typer decides no policy.
 *
 * Note: shift operators (<< / >>) are intentionally NOT checked here — MISRA
 * Rule 10.4 only governs operators subject to the usual arithmetic conversions,
 * and a shift count is promoted independently. A signed shift count is a Rule
 * 10.1 concern handled elsewhere (Issue #1085 review).
 */

import type TExpression from "../../types/syntax/TExpression";
import type ISourceSpan from "../../types/ISourceSpan";
import type ISourceSite from "../../types/ISourceSite";
import BindingSite from "../../utils/BindingSite";
import IMixedTypeCategoryError from "./types/IMixedTypeCategoryError";
import OperatorOperandAnalyzer from "./OperatorOperandAnalyzer";
import EnumValueResolver from "./EnumValueResolver";
import OperandTyper from "../../utils/OperandTyper";
import EssentialCategory from "../../utils/EssentialCategory";
import ComparisonChain from "../../utils/ComparisonChain";
import CompoundOperator from "../../utils/CompoundOperator";
import CLAMP_HELPER_FOR_OPERATOR from "../../types/CLAMP_HELPER_FOR_OPERATOR";
import type IAnalysisContext from "./types/IAnalysisContext";
import type TBinaryOperatorLevel from "./types/TBinaryOperatorLevel";
import type IOperandType from "../../types/IOperandType";
import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import type IAssignmentSyntax from "../../types/syntax/IAssignmentSyntax";
import type TBinaryExpression from "../../types/syntax/TBinaryExpression";
import EnumMemberValue from "./EnumMemberValue";
import ProgramAccesses from "../../utils/ProgramAccesses";
import SourceOrder from "../../utils/SourceOrder";
import ValuePositions from "./helpers/ValuePositions";
import type IValuePositions from "../../types/IValuePositions";
import type IValueSite from "../../types/IValueSite";

/**
 * A Rule 10.4 category: `signed`, `unsigned`, `floating`, `character`,
 * `boolean`, or `enum:<C name>` -- each named enum its own -- or null for an
 * operand with none (an unsuffixed literal, a bit, a struct, an unknown).
 */
type Category = string | null;

/** The places two operands meet: a binary operator, a ternary, a compound assignment */
type TOperatorSite = "binary" | "conditional" | "compound";

/**
 * The compound arm's shifts, whose operands are not Rule 10.4 operands. The
 * binary walk skips the same operators by level (`level === "shift"`); #2049
 * makes the two one rule.
 */
const NOT_RULE_10_4_OPERATORS: ReadonlySet<string> = new Set(["<<", ">>"]);

class MixedCategoryCheck {
  private readonly enums: EnumValueResolver;

  /**
   * Each checked level's own category, for the level that contains it: the
   * running category it folded to, or null when a pair in it differed --
   * already reported there, once. Levels are checked innermost first.
   */
  private readonly levelCategories = new Map<string, Category>();

  constructor(
    private readonly analyzer: MixedTypeCategoryAnalyzer,
    private readonly context: IAnalysisContext,
    private readonly sites: ReadonlyMap<TExpression, IValueSite>,
  ) {
    this.enums = new EnumValueResolver(context);
  }

  /**
   * One key per written node: each lowering builds new objects, so a level is
   * known again by where it was written, not by identity.
   */
  private static writtenAt(expr: TExpression): string {
    const { line, column, endLine, endColumn } = expr.span;
    return `${expr.kind}:${line}:${column}:${endLine}:${endColumn}`;
  }

  /**
   * One category for an operand. An operand that is itself an operator level
   * has the category that level folded to; any other has the category its
   * value leaves share, or null when they have none -- or disagree, which is
   * reported at the inner operator, once.
   */
  private operandCategory(
    operand: TExpression,
    enumBeingDeclared: string | null,
  ): Category {
    const level = OperandTyper.compositeLevelOf(operand);
    const key = level === null ? null : MixedCategoryCheck.writtenAt(level);
    if (key !== null && this.levelCategories.has(key)) {
      return this.levelCategories.get(key) ?? null;
    }
    return EssentialCategory.of(operand, this.context, (leaf) =>
      EnumMemberValue.operandType(leaf, enumBeingDeclared),
    );
  }

  /**
   * Checks one level, folding a running category left to right (#1760
   * review). Only adjacent operands were compared, so a category-less
   * literal between two operands broke the chain: `a * 2 * k` passed. A
   * category-less operand now adopts the running category; an exempt
   * character + integer gives character (MISRA C:2012 D.7); after a pair
   * that differs -- reported there -- the right operand's category runs on.
   *
   * A comparison's result is a Boolean (#1373): `a = b = c` is
   * `(a = b) = c`, so past the first pair a comparison level's left operand
   * is a Boolean, as the parenthesized form's is. Under a relational
   * operator that Boolean is Rule 10.1's (E0807), not this rule's.
   */
  public checkLevel(
    expr: TBinaryExpression,
    level: TBinaryOperatorLevel,
    enumBeingDeclared: string | null,
  ): void {
    const operands = expr.operands;
    let running = this.operandCategory(operands[0], enumBeingDeclared);
    let mixed = false;
    const comparison = level === "equality" || level === "relational";
    for (let i = 1; i < operands.length; i += 1) {
      const right = this.operandCategory(operands[i], enumBeingDeclared);
      const operator = expr.operators[i - 1];
      if (level === "relational" && i > 1) {
        mixed = true;
      } else if (
        this.reportsPair(
          operands[i - 1],
          operands[i],
          level,
          operator,
          enumBeingDeclared,
        )
      ) {
        if (EssentialCategory.differ(running, right, operator)) {
          if (comparison && i > 1) {
            // One error per chain: past it, every operand meets a bool
            if (!mixed) this.addChainError(expr, i);
          } else {
            this.analyzer.addError(
              operands[i].span,
              BindingSite.ofOperands(
                [operands[i - 1], operands[i]],
                this.context,
              ),
              running!,
              right!,
              "binary",
              operator,
              this.hasOwnEnumMember(operands, enumBeingDeclared),
            );
          }
          mixed = true;
        }
      } else if (!this.enumComparison(operands[i - 1], operands[i], level)) {
        // Rule 10.1 rejected an operand of this pair, so the level has no
        // category an enclosing level could report again
        mixed = true;
      }
      running = comparison
        ? "boolean"
        : EssentialCategory.fold(running, right, operator);
    }
    this.levelCategories.set(
      MixedCategoryCheck.writtenAt(expr),
      mixed ? null : running,
    );
  }

  /** E0810 for a comparison chain's bool beside operand `i` (#1373) */
  private addChainError(expr: TBinaryExpression, i: number): void {
    const pairs = ComparisonChain.pairs(expr, this.context);
    this.analyzer.addChainError(
      expr.operands[i].span,
      BindingSite.ofOperands(
        [expr.operands[i - 1], expr.operands[i]],
        this.context,
      ),
      ComparisonChain.message(expr, i),
      pairs === null
        ? "MISRA C:2012 Rule 10.4: both operands must share an essential type category."
        : `MISRA C:2012 Rule 10.4: did you mean '${pairs}'?`,
    );
  }

  /**
   * Whether a member of the enum being declared is among these operands: it
   * is an i32 there (ADR-017), but it has no bits to index, so the help is a
   * cast, not a bit-range reinterpretation
   */
  private hasOwnEnumMember(
    operands: readonly TExpression[],
    enumBeingDeclared: string | null,
  ): boolean {
    if (enumBeingDeclared === null) return false;
    return operands.some((operand) =>
      OperandTyper.valueLeaves(operand, this.context).some(
        (leaf) =>
          leaf?.category === "enum" && leaf.enumTypeName === enumBeingDeclared,
      ),
    );
  }

  /** Whether this rule, not another, reports a mix between two operands */
  private reportsPair(
    left: TExpression,
    right: TExpression,
    level: TBinaryOperatorLevel,
    operator: string,
    enumBeingDeclared: string | null,
  ): boolean {
    if (this.enumComparison(left, right, level)) return false;
    return !this.ownedElsewhere(
      operator,
      EnumMemberValue.operandType(
        OperandTyper.typeOf(left, this.context),
        enumBeingDeclared,
      ),
      EnumMemberValue.operandType(
        OperandTyper.typeOf(right, this.context),
        enumBeingDeclared,
      ),
    );
  }

  /**
   * Whether ADR-017 reports this pair (E0434, with its own message), so that
   * one defect has one code. Asked of E0434's own reading, so the two cannot
   * disagree about what is a cnx enum: a header's enum is not one there,
   * and its comparison with an integer is this rule's mix.
   */
  private enumComparison(
    left: TExpression,
    right: TExpression,
    level: TBinaryOperatorLevel,
  ): boolean {
    if (level !== "equality" && level !== "relational") return false;
    return (
      this.enums.classify(left).kind === "enum" ||
      this.enums.classify(right).kind === "enum"
    );
  }

  /**
   * Whether Rule 10.1 reports this pair: an operand its operator does not
   * take (E0804/E0806/E0807/E0925), so that one defect has one code.
   */
  private ownedElsewhere(
    operator: string,
    left: IOperandType | null,
    right: IOperandType | null,
  ): boolean {
    return (
      !OperatorOperandAnalyzer.admits(operator, left, this.context) ||
      !OperatorOperandAnalyzer.admits(operator, right, this.context)
    );
  }

  /**
   * A conditional's two value arms are Rule 10.4 operands of each other
   * (ruling R3); its condition is not an operand. An arm whose own leaves
   * are mixed has no category, so that defect is reported once, at its own
   * operator, and never again here.
   */
  public checkTernary(
    expr: TExpression,
    enumBeingDeclared: string | null,
  ): void {
    if (expr.kind !== "ternary") return;
    const left = this.operandCategory(expr.whenTrue, enumBeingDeclared);
    const right = this.operandCategory(expr.whenFalse, enumBeingDeclared);
    if (left === null || right === null || left === right) return;
    if (
      (left === EssentialCategory.UNREADABLE_MACRO ||
        right === EssentialCategory.UNREADABLE_MACRO) &&
      !EssentialCategory.differ(left, right, ":")
    ) {
      return;
    }
    this.analyzer.addError(
      expr.whenFalse.span,
      BindingSite.ofOperands([expr.whenTrue, expr.whenFalse], this.context),
      left,
      right,
      "conditional",
    );
  }

  public checkCompound(site: IAssignmentSyntax): void {
    const operator = CompoundOperator.binaryOf(site.operator);
    if (operator === null || NOT_RULE_10_4_OPERATORS.has(operator)) return;

    const value = site.value;
    const target = ValuePositions.destinationOf(this.sites, value);
    if (
      this.ownedElsewhere(
        operator,
        target,
        OperandTyper.typeOf(value, this.context),
      )
    ) {
      return;
    }
    const left = EssentialCategory.ofType(target);
    const right = this.operandCategory(value, null);
    if (EssentialCategory.differ(left, right, operator)) {
      this.analyzer.addError(
        value.span,
        BindingSite.ofOperands([site.target, value], this.context),
        left!,
        right!,
        "compound",
        operator,
      );
    }
  }
}

class MixedTypeCategoryAnalyzer {
  constructor(private readonly context: IAnalysisContext) {}

  private errors: IMixedTypeCategoryError[] = [];

  public analyze(
    program: IProgramSyntax,
    positions: IValuePositions,
  ): IMixedTypeCategoryError[] {
    this.errors = [];
    const check = new MixedCategoryCheck(this, this.context, positions.sites);
    const expressions = EnumMemberValue.expressions(
      program,
      this.context.program,
    );

    // Levels are met outermost first; checked innermost first, so a level
    // that is an operand of another has its category when that one asks
    const levels: Array<
      [TBinaryExpression, TBinaryOperatorLevel, string | null]
    > = [];
    for (const [expr, enumBeingDeclared] of expressions) {
      if (expr.kind !== "binary") continue;
      const level = expr.level;
      if (level === "or" || level === "and" || level === "shift") continue;
      levels.push([expr, level, enumBeingDeclared]);
    }
    levels.reverse();
    for (const [expr, level, enumBeingDeclared] of levels) {
      check.checkLevel(expr, level, enumBeingDeclared);
    }

    for (const site of ProgramAccesses.writes(program)) {
      check.checkCompound(site);
    }
    for (const [expr, enumBeingDeclared] of expressions) {
      check.checkTernary(expr, enumBeingDeclared);
    }

    // Read off 1.2's syntax (#1991); reported in source order
    return this.errors.sort(SourceOrder.bySpan);
  }

  /** The diagnostic's text for each place two categories meet */
  private static message(what: TOperatorSite, pair: string): string {
    if (what === "conditional") {
      return `Conditional operator's value arms have different essential type categories (${pair})`;
    }
    if (what === "compound") {
      return `Compound assignment combines a target and a value of different essential type categories (${pair})`;
    }
    return `Binary operator combines operands of different essential type categories (${pair})`;
  }

  /** E0811's and E0812's text for each place an integer meets an unreadable macro */
  private static unreadableMacroMessage(what: TOperatorSite): string {
    if (what === "conditional") {
      return "Conditional operator's value arms combine an integer and a header macro whose type cnx cannot read";
    }
    if (what === "compound") {
      return "Compound assignment combines an integer and a header macro whose type cnx cannot read";
    }
    return "Binary operator combines an integer operand and a header macro whose type cnx cannot read";
  }

  /** How a category reads in a message */
  private static label(category: string): string {
    if (category.startsWith("enum:")) return `enum ${category.slice(5)}`;
    return category === "boolean" ? "Boolean" : category;
  }

  public addError(
    span: ISourceSpan,
    declaredAt: ISourceSite | undefined,
    left: string,
    right: string,
    what: TOperatorSite = "binary",
    operator?: string,
    castOnly = false,
  ): void {
    if (
      left === EssentialCategory.UNREADABLE_MACRO ||
      right === EssentialCategory.UNREADABLE_MACRO
    ) {
      this.addUnreadableMacroError(span, declaredAt, what, operator);
      return;
    }
    const floating =
      (left === "floating" && EssentialCategory.isInteger(right)) ||
      (right === "floating" && EssentialCategory.isInteger(left));
    const signedness =
      EssentialCategory.isInteger(left) && EssentialCategory.isInteger(right);
    let pair = `${MixedTypeCategoryAnalyzer.label(left)} and ${MixedTypeCategoryAnalyzer.label(right)}`;
    if (floating) pair = "integer and floating";
    if (signedness) pair = "signed and unsigned";
    const rule =
      "MISRA C:2012 Rule 10.4: both operands must share an essential type category. ";
    let helpText = `${rule}Convert one operand explicitly, e.g. with a cast (ADR-024).`;
    if (floating) {
      // A compound assignment's target is its left operand, and a target
      // cannot be cast (#1760 review)
      helpText =
        what === "compound" && EssentialCategory.isInteger(left)
          ? `${rule}The target cannot be converted: write the assignment out with explicit conversions, e.g. x <- (u32)((f32)x * k) (ADR-024).`
          : `${rule}Convert the integer operand with an explicit cast, e.g. (f32)value (ADR-024).`;
    }
    if (EssentialCategory.isCharacterIntegerPair(left, right)) {
      helpText = MixedTypeCategoryAnalyzer.characterHelp(
        rule,
        what,
        left,
        right,
      );
    }
    if (signedness && !castOnly) {
      helpText = `${rule}Reinterpret one operand's bits to match the other with bit indexing, e.g. value[0, 32] (ADR-007/ADR-024).`;
    }
    this.errors.push({
      code: "E0810",
      span,
      message: MixedTypeCategoryAnalyzer.message(what, pair),
      helpText,
      declaredAt,
    });
  }

  /**
   * E0810's help for a character beside an integer. A character literal is
   * essentially character, not a u8 (ADR-024), so the cast goes on the
   * character, in the integer's own category: (i32)'A' beside a signed
   * operand, where (u8)'A' would be the signed and unsigned mix. A compound's
   * target cannot be cast, so a character target writes the assignment out.
   */
  private static characterHelp(
    rule: string,
    what: TOperatorSite,
    left: string,
    right: string,
  ): string {
    const integer = left === "character" ? right : left;
    const cast = integer === "signed" ? "(i32)" : "(u8)";
    if (what === "compound" && left === "character") {
      return `${rule}The target cannot be converted: write the assignment out with the character cast, e.g. s[0] <- ${cast}s[0] - n (ADR-024).`;
    }
    return `${rule}Cast the character to the integer operand's type, e.g. ${cast}'A' (ADR-024).`;
  }

  public addChainError(
    span: ISourceSpan,
    declaredAt: ISourceSite | undefined,
    message: string,
    helpText: string,
  ): void {
    this.errors.push({ code: "E0810", span, message, helpText, declaredAt });
  }

  /** E0811 or E0812: an integer beside a header macro cnx cannot type (#1688, ADR-024) */
  private addUnreadableMacroError(
    span: ISourceSpan,
    declaredAt: ISourceSite | undefined,
    what: TOperatorSite,
    operator: string | undefined,
  ): void {
    // ADR-024's split, by operator: `+ - *` (and their compound forms) make
    // an unreadable macro beside an integer E0811, any other operator E0812.
    // It does not follow which helper 2.2 plans, so a line's code does not
    // change with its modifier or `--debug` (#1790 review).
    const helped =
      operator !== undefined &&
      CLAMP_HELPER_FOR_OPERATOR[operator] !== undefined;
    const why = helped
      ? "this operator would hand it to an overflow helper untyped"
      : "C's usual arithmetic conversions decide this result from the type it really has, which can change a comparison, a bit operation or a quotient (an unsigned 3 < -1 is true)";
    this.errors.push({
      code: helped ? "E0811" : "E0812",
      span,
      message: MixedTypeCategoryAnalyzer.unreadableMacroMessage(what),
      declaredAt,
      helpText: `ADR-024: a header macro is typed from its replacement tokens, and this one's are not a literal expression; ${why}. Cast the macro to the type it has, e.g. (u32)MACRO or (f32)MACRO.`,
    });
  }
}

export default MixedTypeCategoryAnalyzer;
