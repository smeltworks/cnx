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
 * into a whole bitmap to its enum-typed fields (#2583), an initializer's
 * included.
 */

import type IClampedBitmapWrites from "../../types/IClampedBitmapWrites";
import BindingSite from "../../utils/BindingSite";
import ConstantEvaluator from "../../utils/ConstantEvaluator";
import OperandTyper from "../../utils/OperandTyper";
import ProgramAccesses from "../../utils/ProgramAccesses";
import StatementNodes from "../../utils/StatementNodes";
import EnumValueResolver from "./EnumValueResolver";
import FlowTarget from "./helpers/FlowTarget";
import ValuePositions from "./helpers/ValuePositions";
import type IBitmapFieldLayout from "../../types/IBitmapFieldLayout";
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
const FIXED_HELP =
  "ADR-034: a field typed by an enum holds a member of its enum, and this constant fixes every bit of the field whatever the bitmap held. Use a constant that leaves some of the field's bits to the bitmap, or write the member to the field.";
const NEGATIVE_HELP =
  "A bitmap's backing type is unsigned, as a u8 is (ADR-024). Write the constant as the bits it sets: 0xFF, not -1.";
/** ADR-034: the compound operators a whole bitmap takes, whose result is clamped */
const CLAMPED_OPERATORS: ReadonlySet<string> = new Set([
  "+",
  "-",
  "&",
  "|",
  "^",
]);
const COMPARE_HELP =
  "ADR-017: an enum is its own type, not an integer. Compare it with a member of the same enum, or cast explicitly.";

class EnumTypeSafetyCheck {
  private readonly found: IEnumTypeSafetyError[] = [];
  private readonly clamped = new Map<TExpression, string>();
  private readonly clampedCompounds = new Map<IAssignmentSyntax, string>();

  public constructor(
    private readonly values: EnumValueResolver,
    private readonly context: IAnalysisContext,
    private readonly positions: IValuePositions,
  ) {}

  public errors(): IEnumTypeSafetyError[] {
    return this.found;
  }

  /** Each run-time value and compound result clamped into a whole bitmap */
  public clampedWrites(): IClampedBitmapWrites {
    return { values: this.clamped, compounds: this.clampedCompounds };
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
      ),
      declaration.initializer,
    );
  }

  /** `s <- value;`, in a statement or a `for` header */
  public checkSite(site: IAssignmentSyntax): void {
    this.checkBitsWritten(site);
    // Only a plain `<-` assigns a whole value. A compound operator on an
    // enum-typed field is E0925's (`OperatorOperandAnalyzer`), and reporting
    // both would be two diagnostics for one mistake.
    if (site.operator !== "<-") {
      this.checkCompoundOnBitmap(site);
      return;
    }
    this.checkFlow(
      FlowTarget.ofType(OperandTyper.typeOfTarget(site.target, this.context)),
      site.value,
    );
  }

  /**
   * A value placed by its position (#1618): a return, a call argument, or a
   * struct literal's field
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
        ),
        value,
      );
      return;
    }
    if (site.kind !== "argument" && site.kind !== "field") return;
    this.checkFlow(
      FlowTarget.ofPosition(
        ValuePositions.at(this.positions.positions, value),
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
  private checkFlow(
    target: IFlowTarget | null,
    value: TExpression,
    placed: TExpression = value,
  ): void {
    if (target === null) return;
    switch (value.kind) {
      case "parenthesized":
        this.checkFlow(target, value.expression, placed);
        return;
      case "ternary":
        this.checkFlow(target, value.whenTrue, placed);
        this.checkFlow(target, value.whenFalse, placed);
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
    } else if (target.bitmapType !== null) {
      this.checkWholeBitmap(target.bitmapType, value, placed);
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
   * E0428 (#2583): a constant flowing into a whole bitmap is judged field
   * by field, so it is rejected where a field typed by an enum would hold no
   * member of it: the field's bits are known at compile time, and a clamp is
   * for a value known only at run time (ADR-034). A bitmap's own value is
   * judged by the writes that made it. A value known only at run time is
   * clamped into each field's enum, and an operator's result is judged by
   * the bits its constant fixes.
   */
  private checkWholeBitmap(
    bitmap: string,
    value: TExpression,
    placed: TExpression,
  ): void {
    if (value.kind === "missing" || this.isStoredValueOf(bitmap, value)) {
      return;
    }
    const folded = OperandTyper.constantResultOf(value, this.context);
    if (folded.kind !== "value") {
      this.checkOperationWritten(bitmap, value);
      this.checkRunTimeWrite(bitmap, placed);
      return;
    }
    const constant = ConstantEvaluator.toNumber(folded.value) ?? null;
    if (constant === null) return;
    if (this.checkNegative(bitmap, constant, value.span, "written to")) {
      return;
    }
    this.checkSlices(
      bitmap,
      constant,
      value.span,
      `Cannot write ${constant} to the whole bitmap`,
    );
  }

  /**
   * Each enum-typed field's slice of a constant, judged as a value of its
   * enum: E0428 where the slice is no member
   */
  private checkSlices(
    bitmap: string,
    constant: number,
    span: IEnumTypeSafetyError["span"],
    action: string,
  ): void {
    for (const typed of this.enumFieldsOf(bitmap)) {
      const bits = EnumTypeSafetyCheck.sliceOf(constant, typed.field);
      if (typed.members.includes(bits)) continue;
      this.found.push({
        code: "E0428",
        span,
        declaredAt: BindingSite.ofCName(typed.enumType, this.context),
        message: `${action}: field '${typed.name}' would hold ${bits}, which is no member of the enum '${typed.enumType}'`,
        helpText: WHOLE_HELP,
      });
    }
  }

  /** Each field of the bitmap typed by a cnx enum, with its enum's member values */
  private enumFieldsOf(bitmap: string): {
    name: string;
    field: IBitmapFieldLayout;
    enumType: string;
    members: number[];
  }[] {
    const symbols = this.context.symbols;
    return [...(symbols.bitmapFields.get(bitmap) ?? [])].flatMap(
      ([name, field]) => {
        const enumType = field.enumType ?? null;
        const members =
          enumType === null ? undefined : symbols.enumMembers.get(enumType);
        return enumType === null || members === undefined
          ? []
          : [{ name, field, enumType, members: [...members.values()] }];
      },
    );
  }

  /**
   * A value the bitmap already holds, read whole: a name, a member, an
   * element or a call of the same bitmap type. Its fields were judged by the
   * writes that made it. An operator's result (`~s`, `s + 1`) is a new value.
   */
  private isStoredValueOf(bitmap: string, value: TExpression): boolean {
    if (value.kind !== "identifier" && value.kind !== "postfix") return false;
    return OperandTyper.typeOf(value, this.context)?.bitmapTypeName === bitmap;
  }

  /**
   * A value known only at run time written to a whole bitmap is clamped into
   * each enum-typed field's enum, to its nearest member (ADR-034), at the
   * value it is placed as: a ternary is clamped whole.
   */
  private checkRunTimeWrite(bitmap: string, placed: TExpression): void {
    // An argument is passed where C expects a pointer to the bitmap, which
    // #2622 decides, so 2.2 has none to clamp yet
    const argument = this.positions.sites.get(placed)?.site.kind === "argument";
    if (!argument) this.clamped.set(placed, bitmap);
  }

  /**
   * A compound operator on a whole bitmap writes a value known only at run
   * time into each field, so 2.2 clamps its result into each enum-typed
   * field's enum (ADR-034). Only the operators a whole bitmap takes are
   * clamped: `*`, `/`, `%` and the shifts are not.
   */
  private checkCompoundOnBitmap(site: IAssignmentSyntax): void {
    const target = FlowTarget.ofType(
      OperandTyper.typeOfTarget(site.target, this.context),
    );
    if (target?.bitmapType == null || target.dimensions > 0) return;
    const operator = site.operator.slice(0, -2);
    if (!CLAMPED_OPERATORS.has(operator)) return;
    const bitmap = target.bitmapType;
    this.clampedCompounds.set(site, bitmap);
    const operand = this.integerConstantOf(site.value);
    if (operand === null) return;
    this.checkOperation(
      bitmap,
      operator,
      site.operator,
      operand,
      site.value.span,
    );
  }

  /**
   * `c <- c | 0x03`, and `d <- c | 0x03` into another place: the bitmap's
   * own value and a constant, written whole, is judged as that compound
   * operation is
   */
  private checkOperationWritten(bitmap: string, value: TExpression): void {
    if (value.kind !== "binary" || value.operands.length !== 2) return;
    const [left, right] = value.operands;
    const operator = value.operators[0];
    let constant: TExpression | null = null;
    if (this.isStoredValueOf(bitmap, left)) {
      constant = right;
    } else if (this.isStoredValueOf(bitmap, right)) {
      constant = left;
    }
    const operand = constant === null ? null : this.integerConstantOf(constant);
    if (operand === null) return;
    this.checkOperation(bitmap, operator, operator, operand, value.span);
  }

  /**
   * E0868, as for a u8: a negative constant has no bits a field of the
   * unsigned bitmap can take, so the judgment of an enum-typed field's bits
   * cannot be made: written whole, or as a `|` operand. Reported only on a
   * bitmap with a field typed by an enum; on any other bitmap the value is
   * #2643's. True when `constant` is negative, so the caller judges no slice
   * of it.
   */
  private checkNegative(
    bitmap: string,
    constant: number,
    span: IEnumTypeSafetyError["span"],
    how: string,
  ): boolean {
    if (constant >= 0) return false;
    if (this.enumFieldsOf(bitmap).length === 0) return true;
    this.found.push({
      code: "E0868",
      span,
      message: `Negative value ${constant} cannot be ${how} the whole bitmap: its fields hold no negative values`,
      helpText: NEGATIVE_HELP,
    });
    return true;
  }

  /** A field's own bits of a non-negative value, as the field holds them */
  private static sliceOf(value: number, field: IBitmapFieldLayout): number {
    return Math.floor(value / 2 ** field.offset) % 2 ** field.width;
  }

  /**
   * E0428 (ADR-034): an operation on the whole bitmap with a constant
   * operand, where the constant fixes every bit of an enum-typed field
   * whatever the bitmap held -- `|` with all of the field's bits set, `&`
   * with none -- and the bits it fixes are no member. The field's result is
   * then known at compile time. Any other result depends on the bitmap's
   * value at run time, and 2.2 clamps it. `spelled` is the operator as the
   * source writes it.
   */
  private checkOperation(
    bitmap: string,
    operator: string,
    spelled: string,
    operand: number,
    span: IEnumTypeSafetyError["span"],
  ): void {
    if (operator !== "|" && operator !== "&") return;
    // A negative `&` operand's bits are judged as they are: its field slice
    // is 0 exactly when C's two's-complement bits there are. A negative `|`
    // operand's slice is not the bits C sets, so it is E0868.
    const how = `used with '${spelled}' on`;
    if (operator === "|" && this.checkNegative(bitmap, operand, span, how)) {
      return;
    }
    for (const typed of this.enumFieldsOf(bitmap)) {
      const field = typed.field;
      const full = 2 ** field.width - 1;
      const slice = EnumTypeSafetyCheck.sliceOf(operand, field);
      let fixed: number | null = null;
      if (operator === "|" && slice === full) fixed = full;
      if (operator === "&" && slice === 0) fixed = 0;
      if (fixed === null || typed.members.includes(fixed)) continue;
      this.found.push({
        code: "E0428",
        span,
        declaredAt: BindingSite.ofCName(typed.enumType, this.context),
        message: `Cannot use '${spelled}' with ${operand} on the whole bitmap: field '${typed.name}' would hold ${fixed} whatever it held, which is no member of the enum '${typed.enumType}'`,
        helpText: FIXED_HELP,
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
  private clamped: IClampedBitmapWrites = {
    values: new Map(),
    compounds: new Map(),
  };

  /** #1456: handed in rather than read off shared state. */
  constructor(private readonly context: IAnalysisContext) {}

  /**
   * After `analyze`: each value known only at run time written to a whole
   * bitmap with a field typed by an enum, and each compound assignment to
   * one, with the bitmap's C name, which 2.2 clamps field by field (ADR-034)
   */
  public clampedWrites(): IClampedBitmapWrites {
    return this.clamped;
  }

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
    this.clamped = check.clampedWrites();
    return check.errors().sort(SourceOrder.bySpan);
  }
}

export default EnumTypeSafetyAnalyzer;
