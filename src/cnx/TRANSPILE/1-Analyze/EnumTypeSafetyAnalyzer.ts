/**
 * ADR-017 enum type safety: E0428 (assignment) and E0434 (comparison).
 *
 * #1322. This replaces EIGHT throws in `output/` -- five in
 * `EnumAssignmentValidator` and three in `BinaryExprUtils` -- all driven by one
 * 248-line resolver that answered "what enum type is this expression?" by
 * splitting the expression's SOURCE TEXT on `.`.
 *
 * ## The three fallbacks were one decision
 *
 * `Cannot assign non-enum value to T enum` was thrown from three arms, each
 * reached by a different shape of dotted text: a `this.` path, a path of three
 * or more components, and a path of two. They are not three rules. They are one
 * rule -- the value is not of the target enum type -- reached after the text
 * split failed to prove otherwise. Written as one question about a resolved
 * type, the arms disappear.
 *
 * ## The holes that asking about characters left
 *
 * The text split could only recognize what it had patterns for, so everything
 * else fell through as accepted. Verified by probe, each of these compiled and
 * emitted C:
 *
 *     State a <- flag;      // a bool
 *     State b <- x;         // an f32
 *     State c <- f();       // a call returning u32
 *     State d <- 1 + 1;     // emitted `State d = 2;`
 *
 * The last is the sharpest: ADR-017 lists `s <- 1;` as an ERROR, and the only
 * reason `1 + 1` was not one is that the check matched the source text against a pattern for a
 * bare integer literal while constant folding happens later, in codegen. A
 * rule with a hole is worse than no rule, because people trust it.
 *
 * Resolving the value's declared TYPE instead closes all four, and closes them
 * the same way, because they were never four cases.
 *
 * ## Why it does not reject what it cannot resolve
 *
 * An unresolved name is another diagnostic's to report -- E0427 already does --
 * so an unresolvable value is passed over rather than guessed at. That is the
 * same conservatism `CompoundAssignmentAnalyzer` needed, and for the same
 * reason: the alternative is a diagnostic that fires on valid code whenever the
 * resolver has a gap.
 *
 * Every type -- a value's, a target's, a declaration's written type -- comes
 * from the one operand typer (#1668), and every assignment site is read, `for`
 * headers included (#1726) -- a `for` header's declaration too. Every site is
 * read off 1.2's syntax (#1991).
 *
 * ## One judgment of a value flowing into a type (#2623)
 *
 * E0428 was checked where a value was declared or assigned, and nowhere else:
 * `takeMode(3)`, `return 3` and `h <- {m: 3}` compiled, and the C++ output
 * failed g++. It is now one judgment, `checkFlow`, applied wherever a value
 * lands: an initializer, an assignment, a call argument, a `return`, a struct
 * literal's field, each arm of a ternary and each element of a list. An
 * integer header macro is the integer it expands to (ADR-024, #2424), folded
 * by the evaluator E0868 uses. The same judgment holds a constant flowing
 * into a whole bitmap to its enum-typed fields (#2583); an initializer is
 * exempt there until the owner rules on #2619.
 */

import BindingSite from "../../utils/BindingSite";
import ConstantEvaluator from "../../utils/ConstantEvaluator";
import OperandTyper from "../../utils/OperandTyper";
import ProgramAccesses from "../../utils/ProgramAccesses";
import StatementNodes from "../../utils/StatementNodes";
import EnumValueResolver from "./EnumValueResolver";
import FlowTarget from "./helpers/FlowTarget";
import ValuePositions from "./helpers/ValuePositions";
import type IFlowTarget from "./types/IFlowTarget";
import type IValuePositions from "../../types/IValuePositions";
import IEnumTypeSafetyError from "./types/IEnumTypeSafetyError";
import type IAnalysisContext from "./types/IAnalysisContext";
import type IAssignmentSyntax from "../../types/syntax/IAssignmentSyntax";
import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import type IVariableDeclarationSyntax from "../../types/syntax/IVariableDeclarationSyntax";
import type TExpression from "../../types/syntax/TExpression";
import SourceOrder from "../../utils/SourceOrder";

const ASSIGN_HELP =
  "ADR-017: an enum is its own type, not an integer. Assign one of its members, or convert explicitly with a cast.";
const BITS_HELP =
  "ADR-034: a field typed by an enum takes a whole member of its enum, and a bit or a bit range of it is an integer. Assign a member to the whole field.";
const WHOLE_HELP =
  "ADR-034: a field typed by an enum holds a member of its enum. Write a constant whose bits there are a member's, or write the member to the field.";
const COMPARE_HELP =
  "ADR-017: an enum is its own type, not an integer. Compare it with a member of the same enum, or cast explicitly.";

class EnumTypeSafetyCheck {
  private readonly found: IEnumTypeSafetyError[] = [];

  public constructor(
    private readonly values: EnumValueResolver,
    private readonly context: IAnalysisContext,
    private readonly positions: IValuePositions,
  ) {}

  public errors(): IEnumTypeSafetyError[] {
    return this.found;
  }

  /** Every variable declaration: global, scope member, local, `for` header */
  /** `State s <- value;` -- the declared type names the target. */
  public checkDeclaration(declaration: IVariableDeclarationSyntax): void {
    if (declaration.initializer === null) return;
    this.checkFlow(
      FlowTarget.ofType(
        OperandTyper.typeOfWritten(
          declaration.type,
          this.context,
          declaration.span,
        ),
        true,
      ),
      declaration.initializer,
    );
  }

  /** `s <- value;`, in a statement or a `for` header */
  public checkSite(site: IAssignmentSyntax): void {
    this.checkBitsWritten(site);
    // Only a plain `<-` assigns a whole value. A compound operator on an enum
    // is E0857's business, and reporting both would be two diagnostics for
    // one mistake. One on a whole bitmap is a value known only at run time,
    // which waits on the owner (#2619).
    if (site.operator !== "<-") return;
    this.checkFlow(
      FlowTarget.ofType(
        OperandTyper.typeOfTarget(site.target, this.context),
        false,
      ),
      site.value,
    );
  }

  /**
   * A value placed by its position (#1618): a return, a call argument, or a
   * struct literal's field. A field of a literal that initializes a
   * declaration is part of that initializer.
   */
  public checkPlaced(value: TExpression): void {
    const at = this.positions.sites.get(value);
    if (at === undefined) return;
    const site = at.site;
    if (site.kind === "return") {
      const fn = site.function;
      this.checkFlow(
        FlowTarget.ofType(
          OperandTyper.typeOfWritten(fn.returnType, this.context, fn.span),
          false,
        ),
        value,
      );
      return;
    }
    if (site.kind !== "argument" && site.kind !== "field") return;
    this.checkFlow(
      FlowTarget.ofPosition(
        ValuePositions.at(this.positions.positions, value),
        site.kind === "field" && FlowTarget.initializes(at.outer),
        this.context,
      ),
      value,
    );
  }

  /**
   * The one judgment of a value flowing into a type (#2623, #2583): an
   * integer into an enum is E0428 (ADR-017), and a constant into a bitmap
   * whose field would hold no member of its enum is E0428 (derived from
   * ADR-034 rule 2). A ternary flows each arm, and a list each element.
   */
  private checkFlow(target: IFlowTarget | null, value: TExpression): void {
    if (target === null) return;
    switch (value.kind) {
      case "parenthesized":
        this.checkFlow(target, value.expression);
        return;
      case "ternary":
        this.checkFlow(target, value.whenTrue);
        this.checkFlow(target, value.whenFalse);
        return;
      case "arrayInitializer": {
        if (target.dimensions === 0) return;
        const element = { ...target, dimensions: target.dimensions - 1 };
        for (const listed of value.elements) this.checkFlow(element, listed);
        if (value.fill) this.checkFlow(element, value.fill);
        return;
      }
      default:
        break;
    }
    if (target.dimensions > 0) return;
    if (target.enumType !== null) {
      this.checkEnumValue(target.enumType, value);
    } else if (target.bitmapType !== null && !target.initializer) {
      // #2619: whether a constant initializer is judged is the owner's to
      // rule; until then it is the variable's starting state (7424404846)
      this.checkWholeBitmap(target.bitmapType, value);
    }
  }

  /**
   * E0428 (#2583, derived from ADR-034 rule 2): a write to a bit or a bit
   * range of a field typed by an enum puts an integer into the enum --
   * `s.MODE[0, 2] <- 3` can store a pattern no member has, which rule 2
   * rejects when written to the whole field. A compound operator on a
   * subscript is E0857's.
   */
  private checkBitsWritten(site: IAssignmentSyntax): void {
    if (site.operator !== "<-" || site.target.kind !== "postfix") return;
    for (const step of OperandTyper.chainOf(site.target, this.context).steps) {
      const typed = step.enumField;
      if (typed?.use !== "bits") continue;
      const enumType = typed.enumType;
      this.found.push({
        code: "E0428",
        span: site.value.span,
        declaredAt: BindingSite.ofCName(enumType, this.context),
        message: `Cannot write bits of field '${typed.field.fieldName}': it holds the enum '${enumType}'`,
        helpText: BITS_HELP,
      });
    }
  }

  /**
   * E0428 (#2583, derived from ADR-034 rule 2): a constant flowing into a
   * whole bitmap is judged field by field, so it is rejected where a field
   * typed by an enum would hold no member of it. A bitmap's own value is
   * judged by the writes that made it, and a value known only at run time is
   * an open question (#2619), so neither is judged here.
   */
  private checkWholeBitmap(bitmap: string, value: TExpression): void {
    if (OperandTyper.typeOf(value, this.context)?.bitmapTypeName != null) {
      return;
    }
    const constant = this.integerConstantOf(value);
    if (constant === null || constant < 0) return;
    const symbols = this.context.symbols;
    for (const [name, field] of symbols.bitmapFields.get(bitmap) ?? []) {
      const members = symbols.enumMembers.get(field.enumType ?? "");
      if (members === undefined) continue;
      const bits = Math.floor(constant / 2 ** field.offset) % 2 ** field.width;
      if ([...members.values()].includes(bits)) continue;
      this.found.push({
        code: "E0428",
        span: value.span,
        declaredAt: BindingSite.ofCName(field.enumType, this.context),
        message: `Cannot write ${constant} to the whole bitmap: field '${name}' would hold ${bits}, which is no member of the enum '${field.enumType}'`,
        helpText: WHOLE_HELP,
      });
    }
  }

  /**
   * A value's integer, folded by the one evaluator that reads a header's
   * macros too, as E0868 does (`u8 x <- BIG`); null when it does not fold
   */
  private integerConstantOf(value: TExpression): number | null {
    const folded = OperandTyper.constantResultOf(value, this.context);
    return folded.kind === "value" && folded.typeName !== "bool"
      ? (ConstantEvaluator.toNumber(folded.value) ?? null)
      : null;
  }

  /**
   * How a classified operand is named in a message.
   *
   * #1322 review: this mapping was written twice in this file -- once in the
   * assignment path, once as a local arrow in the comparison path -- so the
   * two messages were free to drift into describing one verdict differently.
   */
  private static describe(
    verdict: ReturnType<EnumValueResolver["classify"]>,
  ): string {
    if (verdict.kind === "enum") return `${verdict.typeName} enum`;
    if (verdict.kind === "integer") return "integer";
    return "non-enum value";
  }

  /**
   * E0428 (ADR-017): a value flowing into `targetType` is a member of it. An
   * integer header macro is the integer it expands to (ADR-024, #2424).
   */
  private checkEnumValue(targetType: string, value: TExpression): void {
    let verdict = this.values.classify(value);
    if (
      verdict.kind === "unresolved" &&
      !EnumValueResolver.isPureMemberPath(value)
    ) {
      if (this.integerConstantOf(value) === null) return;
      verdict = { kind: "integer" };
    }
    if (verdict.kind === "enum" && verdict.typeName === targetType) return;

    this.found.push({
      code: "E0428",
      span: value.span,
      declaredAt: BindingSite.ofCName(targetType, this.context),
      message: `Cannot assign ${EnumTypeSafetyCheck.describe(verdict)} to ${targetType} enum`,
      helpText: ASSIGN_HELP,
    });
  }

  /** Call arguments and struct literal fields, then the comparisons */
  public checkExpression(expr: TExpression): void {
    if (expr.kind === "postfix") {
      for (const op of expr.ops) {
        if (op.kind !== "call") continue;
        for (const argument of op.arguments) this.checkPlaced(argument);
      }
      return;
    }
    if (expr.kind === "structInitializer") {
      for (const field of expr.fields) this.checkPlaced(field.value);
      return;
    }
    this.checkComparison(expr);
  }

  /** `a = b`, `a != b` and the relational operators */
  private checkComparison(expr: TExpression): void {
    if (expr.kind !== "binary") return;
    if (expr.level !== "equality" && expr.level !== "relational") return;

    const left = this.values.classify(expr.operands[0]);
    const right = this.values.classify(expr.operands[1]);
    if (left.kind === "unresolved" || right.kind === "unresolved") return;
    if (left.kind !== "enum" && right.kind !== "enum") return;
    if (
      left.kind === "enum" &&
      right.kind === "enum" &&
      left.typeName === right.typeName
    ) {
      return;
    }

    this.found.push({
      code: "E0434",
      span: expr.operands[1].span,
      declaredAt: BindingSite.ofCName(
        (left.kind === "enum" ? left : right.kind === "enum" ? right : null)
          ?.typeName ?? null,
        this.context,
      ),
      message: `Cannot compare ${EnumTypeSafetyCheck.describe(left)} to ${EnumTypeSafetyCheck.describe(right)}`,
      helpText: COMPARE_HELP,
    });
  }
}

class EnumTypeSafetyAnalyzer {
  /** #1456: handed in rather than read off shared state. */
  constructor(private readonly context: IAnalysisContext) {}

  public analyze(
    program: IProgramSyntax,
    positions: IValuePositions,
  ): IEnumTypeSafetyError[] {
    const check = new EnumTypeSafetyCheck(
      new EnumValueResolver(this.context),
      this.context,
      positions,
    );
    for (const { declaration } of program.members) {
      for (const statement of StatementNodes.in(declaration)) {
        if (statement.kind === "return" && statement.value) {
          check.checkPlaced(statement.value);
        }
      }
    }
    ProgramAccesses.checkEverything(program, check);
    return check.errors().sort(SourceOrder.bySpan);
  }
}

export default EnumTypeSafetyAnalyzer;
