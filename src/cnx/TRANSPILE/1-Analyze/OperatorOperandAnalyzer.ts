/**
 * Operator Operand Analyzer
 *
 * MISRA C:2012 Rule 10.1: "Operands shall not be of an inappropriate essential
 * type." Each arithmetic, bitwise, shift and relational operator takes a set
 * of operand types, and an operand outside that set is an error. The set is an
 * allow-list (#1191): an array, a struct, a string, a float
 * under a bitwise or shift operator, or a type added later is rejected because
 * it is not in the set, not because some check names it.
 *
 * Before this, each wrong type had its own analyzer -- a bool here, a float
 * under `%` there -- and anything none of them named reached C: `row + 1` on a
 * `u8[3]` computed on the array's address (#1191), and `k << 1` on an `f32`
 * emitted C that gcc rejects (#1798).
 *
 * A C string (`cstring`) is a C pointer, and cnx has no pointer arithmetic
 * (ADR-006), so only the comparisons take one (ADR-046, #2348). An opaque
 * handle is one too (ADR-030), and takes the same operators. `+` joins
 * strings, so a string beside a number is no concatenation either (ADR-045).
 *
 * Which code reports a rejection depends only on what the operand is: a bool
 * is E0807 (a bool target of a compound assignment E0806, Issue #1145), a
 * float under `%` is E0804, and everything else is E0925.
 *
 * Equality and the logical operators are not this rule's: cnx requires
 * conditions to be explicit comparisons, so `if (flag = true)` must stay
 * legal, and `!flag` remains the way to negate.
 *
 * An operand whose type cnx cannot read is admitted, so the C compiler judges
 * it as before: one with no type at all, an unreadable header macro (#1688),
 * or a C++ overload set whose return categories disagree. Unknown is not
 * "not a number".
 *
 * Every operand is typed by the one operand typer (#1668), the same fact
 * E0810 reads; `admits` is where E0810 defers to this rule, so one defect
 * is reported under one code.
 */

import BindingSite from "../../utils/BindingSite";
import IOperatorOperandError from "./types/IOperatorOperandError";
import ComparisonChain from "../../utils/ComparisonChain";
import OperandTyper from "../../utils/OperandTyper";
import StringOperand from "../../utils/StringOperand";
import CompoundAssignmentAnalyzer from "./CompoundAssignmentAnalyzer";
import CompoundOperator from "../../utils/CompoundOperator";
import EnumMemberValue from "./EnumMemberValue";
import ExpressionShape from "../../utils/ExpressionShape";
import ProgramAccesses from "../../utils/ProgramAccesses";
import SourceOrder from "../../utils/SourceOrder";
import SourceSpanRange from "../../utils/SourceSpanRange";
import type IAnalysisContext from "./types/IAnalysisContext";
import type ISourceSpan from "../../types/ISourceSpan";
import type IOperandType from "../../types/IOperandType";
import type TEssentialCategory from "../../types/TEssentialCategory";
import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import type IAssignmentSyntax from "../../types/syntax/IAssignmentSyntax";
import type TBinaryExpression from "../../types/syntax/TBinaryExpression";
import type TExpression from "../../types/syntax/TExpression";
import ValuePositions from "./helpers/ValuePositions";
import type IValuePositions from "../../types/IValuePositions";
import type IValueSite from "../../types/IValueSite";
import HeaderReading from "../../utils/HeaderReading";

type TCategories = ReadonlySet<TEssentialCategory>;

const INTEGER: TCategories = new Set(["signed", "unsigned"]);
const ARITHMETIC: TCategories = new Set(["signed", "unsigned", "floating"]);
/**
 * MISRA C:2012 Rule 10.1: a char is an operand of `+` and `-`. Which other
 * operand it may meet there is Rule 10.2's, which this table does not check.
 */
const ADDITIVE: TCategories = new Set([...ARITHMETIC, "character"]);
/** ADR-017: an enum compares with its own type's members */
const RELATIONAL: TCategories = new Set([...ADDITIVE, "enum"]);

/** What each binary operator takes; an operator not listed is not this rule's */
const BINARY: ReadonlyMap<string, TCategories> = new Map([
  ["+", ADDITIVE],
  ["-", ADDITIVE],
  ["*", ARITHMETIC],
  ["/", ARITHMETIC],
  ["%", INTEGER],
  ["&", INTEGER],
  ["|", INTEGER],
  ["^", INTEGER],
  ["<<", INTEGER],
  [">>", INTEGER],
  ["<", RELATIONAL],
  [">", RELATIONAL],
  ["<=", RELATIONAL],
  [">=", RELATIONAL],
]);

/** Prefix `-` and `~`; `!` and `&` are not this rule's */
const UNARY: ReadonlyMap<string, TCategories> = new Map([
  ["-", ARITHMETIC],
  ["~", INTEGER],
]);

/** Why an operand is outside its operator's set, which picks the message */
type TRejection =
  | "bool"
  | "floatModulo"
  | "array"
  | "floating"
  | "character"
  | "enum"
  | "string"
  | "cstring"
  | "handle"
  | "struct"
  | "other";

const NOUNS: Readonly<
  Record<Exclude<TRejection, "bool" | "floatModulo">, string>
> = {
  array: "an array",
  floating: "a float",
  character: "a char",
  enum: "an enum",
  string: "a string",
  cstring: "a C string",
  handle: "an opaque handle",
  struct: "a struct",
  other: "this value",
};

const HELP: Readonly<
  Record<Exclude<TRejection, "bool" | "floatModulo">, string>
> = {
  array: "an array is not a number. Subscript it down to one element first.",
  floating: "shift and bitwise operators take integers only.",
  character:
    "a char takes only binary '+' and '-' and the comparisons. Cast it to an integer type first, e.g. (u8)value.",
  enum: "an enum is not a number (ADR-017). Cast it to an unsigned type first, e.g. (u8)value.",
  string:
    "a string is not a number. Join strings with '+' and compare them with '=', '!=', '<', '>', '<=' or '>='.",
  cstring:
    "a C string is a C pointer, and cnx has no pointer arithmetic (ADR-006). Pass it whole, or copy it into a string<N> and take a substring of that.",
  handle:
    "an opaque handle is a C pointer, and cnx has no pointer arithmetic (ADR-006). Pass it whole to the C functions that take it.",
  struct: "a struct is not a number. Use one of its fields.",
  other: "this operator takes numbers only.",
};

/**
 * Checks each operator against the sets above. `enumBeingDeclared` is the
 * enum whose member values are being read (`EnumMemberValue`), handed to each
 * check rather than held, so it cannot outlive the member values it is for.
 */
class OperatorOperandCheck {
  constructor(
    private readonly analyzer: OperatorOperandAnalyzer,
    private readonly context: IAnalysisContext,
    private readonly sites: ReadonlyMap<TExpression, IValueSite>,
  ) {}

  private rejection(
    operator: string,
    admits: TCategories,
    expr: TExpression,
    enumBeingDeclared: string | null,
  ): TRejection | null {
    // A string literal has no operand type, but it is a string (ADR-045)
    if (ExpressionShape.isStringLiteral(expr)) {
      return operator === "+" ? null : "string";
    }
    return OperatorOperandAnalyzer.rejection(
      operator,
      admits,
      EnumMemberValue.operandType(
        OperandTyper.typeOf(expr, this.context),
        enumBeingDeclared,
      ),
      this.context,
    );
  }

  /**
   * One error per operator whose left or right operand is outside its set,
   * reported at the offending operand -- `flag / other` is one mistake.
   * `operators[i]` joins operand `i` to `i + 1`. Past the first pair, a
   * relational level's left operand is the comparison before it, a bool
   * (#1373): `a < b < c` is `(a < b) < c`, reported at that comparison.
   */
  public checkExpression(
    expr: TExpression,
    enumBeingDeclared: string | null,
  ): void {
    if (expr.kind === "unary") this.checkUnary(expr, enumBeingDeclared);
    if (expr.kind === "binary") this.checkLevel(expr, enumBeingDeclared);
  }

  private checkLevel(
    level: TBinaryExpression,
    enumBeingDeclared: string | null,
  ): void {
    level.operators.forEach((operator, i) => {
      const admits = BINARY.get(operator);
      if (admits === undefined) return;
      const left = level.operands[i];
      const right = level.operands[i + 1];
      // ADR-045 (#1956): two strings are ordered by content, and a string
      // beside anything else is E0929's (StringComparisonAnalyzer)
      if (
        level.level === "relational" &&
        i === 0 &&
        (StringOperand.is(left, this.context) ||
          StringOperand.is(right, this.context))
      ) {
        return;
      }
      if (level.level === "relational" && i > 0) {
        // One error per chain: addError keeps the first at a position
        const comparison = SourceSpanRange.between(
          level.operands[0].span,
          left.span,
        );
        const pairs = ComparisonChain.pairs(level, this.context);
        this.analyzer.addChainError(
          comparison,
          ComparisonChain.message(level, i + 1),
          pairs === null
            ? "MISRA C:2012 Rule 10.1: a bool is not a number."
            : `MISRA C:2012 Rule 10.1: did you mean '${pairs}'?`,
        );
        return;
      }
      const leftRejection = this.rejection(
        operator,
        admits,
        left,
        enumBeingDeclared,
      );
      const rejection =
        leftRejection ??
        this.rejection(operator, admits, right, enumBeingDeclared);
      if (rejection === null) {
        this.checkConcatenation(operator, left, right);
        return;
      }
      // E0804 has always been reported at the left operand
      const at =
        leftRejection !== null || rejection === "floatModulo" ? left : right;
      this.analyzer.addError(at, operator, rejection);
    });
  }

  /**
   * ADR-045: `+` joins two strings, so a string beside a number is not a
   * concatenation; in C it was arithmetic on the string's address (#2348).
   * Reported at the string.
   */
  private checkConcatenation(
    operator: string,
    left: TExpression,
    right: TExpression,
  ): void {
    if (operator !== "+") return;
    const leftIsString = this.isStringExpression(left);
    if (leftIsString === this.isStringExpression(right)) return;
    const [text, other] = leftIsString ? [left, right] : [right, left];
    // `s[i]` beside a string is a one-character substring (ADR-045)
    if (
      OperandTyper.isSubstring(
        ExpressionShape.unparenthesized(other),
        this.context,
      )
    ) {
      return;
    }
    if (
      OperatorOperandCheck.isNumber(OperandTyper.typeOf(other, this.context))
    ) {
      this.analyzer.addError(text, operator, "string");
    }
  }

  private isStringExpression(expr: TExpression): boolean {
    if (
      ExpressionShape.isStringLiteral(ExpressionShape.unparenthesized(expr))
    ) {
      return true;
    }
    const typed = OperandTyper.typeOf(expr, this.context);
    return typed !== null && OperatorOperandAnalyzer.isString(typed);
  }

  /**
   * A number `+` admits: an integer, float or char, a number literal, or a
   * whole bitmap, which is its backing integer (ADR-034)
   */
  private static isNumber(typed: IOperandType | null): boolean {
    if (typed === null) return false;
    if (typed.bitmapTypeName !== null) return true;
    if (typed.form.kind === "literal") return typed.form.literal !== "bool";
    return ADDITIVE.has(typed.category);
  }

  private checkUnary(
    expr: Extract<TExpression, { readonly kind: "unary" }>,
    enumBeingDeclared: string | null,
  ): void {
    const admits = UNARY.get(expr.operator);
    if (admits === undefined) return;
    const rejection = this.rejection(
      expr.operator,
      admits,
      expr.operand,
      enumBeingDeclared,
    );
    if (rejection !== null)
      this.analyzer.addError(expr, expr.operator, rejection);
  }

  /**
   * A compound assignment applies a binary operator that the expression
   * grammar never expresses as a level, so both halves are checked here:
   * `n +<- flag` must fail as `n <- n + flag` does. A bool target is E0806.
   * The value is judged before the target's shape, as on main, so `m +<- f`
   * with a bool `f` stays E0807 whatever `m` is; a whole array or string
   * target is then E0857's (`CompoundAssignmentAnalyzer`).
   */
  public checkAssignment(site: IAssignmentSyntax): void {
    const operator = CompoundOperator.binaryOf(site.operator);
    if (operator === null) return;
    const target = ValuePositions.assignedTo(this.sites, site);
    if (OperandTyper.isBoolean(target)) {
      this.analyzer.addCompoundAssignmentError(site.target);
      return;
    }
    const admits = BINARY.get(operator);
    if (admits === undefined) return;
    // ADR-034 (#2583): a field typed by an enum reads as the enum, so a
    // compound operator on it is an enum operand, E0925, and not E0857
    const enumField =
      OperandTyper.chainOf(site.target, this.context).steps.at(-1)?.enumField ??
      null;
    // A whole-array or string target is E0857's whatever its value (#2193)
    if (
      enumField === null &&
      CompoundAssignmentAnalyzer.rejectsTarget(
        site.target,
        target,
        this.context,
      )
    ) {
      return;
    }
    const rejection = this.rejection(operator, admits, site.value, null);
    if (rejection !== null) {
      this.analyzer.addError(site.value, site.operator, rejection);
      return;
    }
    if (enumField !== null) {
      this.analyzer.addEnumFieldCompoundError(site, enumField.enumType);
      return;
    }
    // An enum target, `m +<- 1`, is #2264's open question, so it is left as
    // on main until that is decided
    if (target?.category === "enum") return;
    const targetRejection = OperatorOperandAnalyzer.rejection(
      operator,
      admits,
      target,
      this.context,
    );
    if (targetRejection !== null) {
      this.analyzer.addError(site.target, site.operator, targetRejection, true);
    }
  }
}

class OperatorOperandAnalyzer {
  private errors: IOperatorOperandError[] = [];
  /** One error per source position: `-row + 1` is one mistake, at `row` */
  private readonly reportedAt = new Set<string>();

  /** #1456: handed in rather than read off shared state. */
  // eslint-disable-next-line @typescript-eslint/lines-between-class-members
  constructor(private readonly context: IAnalysisContext) {}

  /**
   * Whether `operator` takes this operand. E0810 asks, so that an operand
   * this rule rejects is not also reported as a category mix (#1668).
   */
  static admits(
    operator: string,
    operand: IOperandType | null,
    context: IAnalysisContext,
  ): boolean {
    const admits = BINARY.get(operator);
    return (
      admits === undefined ||
      OperatorOperandAnalyzer.rejection(operator, admits, operand, context) ===
        null
    );
  }

  /**
   * No MISRA rule governs a cnx string, which has no essential type, so its
   * rejection cites ADR-045, as E0929 does
   */
  private static citation(rejection: TRejection): string {
    if (rejection === "string") return "ADR-045";
    if (rejection === "cstring") return "ADR-046";
    if (rejection === "handle") return "ADR-030";
    return "MISRA C:2012 Rule 10.1";
  }

  /** Why `operand` is outside `admits`, or null when it is in it */
  static rejection(
    operator: string,
    admits: TCategories,
    operand: IOperandType | null,
    context: IAnalysisContext,
  ): TRejection | null {
    if (operand === null) return null;
    if (OperandTyper.isBoolean(operand)) return "bool";
    const form = operand.form;
    // A ternary is each of its arms: `(c ? row : n) + 1` is an array operand
    if (form.kind === "ternary") {
      for (const arm of form.arms) {
        const rejection = OperatorOperandAnalyzer.rejection(
          operator,
          admits,
          arm,
          context,
        );
        if (rejection !== null) return rejection;
      }
      return null;
    }
    // A C string is a C pointer: only the comparisons take one (ADR-046)
    if (operand.typeName === "cstring") {
      return admits === RELATIONAL ? null : "cstring";
    }
    // A string -- a C `char[N]` among them -- before its dimensions: under
    // `+` it is concatenation, not an array (ADR-045)
    if (OperatorOperandAnalyzer.isString(operand)) {
      return operator === "+" ? null : "string";
    }
    if (operand.dimensions.length > 0) return "array";
    // One bit or a bit range of a scalar is an unsigned value (ADR-007)
    if (form.kind === "bitRange") return null;
    if (form.kind === "unreadableMacro") return null;
    if (form.kind === "foreign" && form.indeterminate) return null;
    const category = operand.category;
    // A composite whose leaves are not one number category was judged at
    // those leaves -- `(flag + 1) * 2` is one E0807, at `flag` -- and so was
    // an enum composite, `(Perm.READ | Perm.WRITE) + 1`
    if (
      form.kind === "composite" &&
      (category === "none" || category === "boolean" || category === "enum")
    ) {
      return null;
    }
    if (category === "none") {
      return OperatorOperandAnalyzer.uncategorized(operand, admits, context);
    }
    if (admits.has(category)) return null;
    // A C header's enum is not ADR-017's: which operators take one is open
    // (#2352), so this rule admits it, as before, until that is decided. A
    // composite never reaches here, so this is one header value.
    if (category === "enum" && operand.enumTypeName === null) return null;
    switch (category) {
      case "floating":
        return operator === "%" ? "floatModulo" : "floating";
      case "character":
      case "enum":
        return category;
      default:
        return "other";
    }
  }

  /**
   * ADR-045's string: a `string<N>` or `string`, a C `char` array, or a
   * concatenation whose every leaf is one
   */
  static isString(operand: IOperandType): boolean {
    if (
      OperandTyper.isString(operand) ||
      (operand.typeName === "char" && operand.dimensions.length === 1)
    ) {
      return true;
    }
    const form = operand.form;
    return (
      form.kind === "composite" &&
      form.leaves.length > 0 &&
      form.leaves.every(
        (leaf) => leaf !== null && OperatorOperandAnalyzer.isString(leaf),
      )
    );
  }

  /**
   * An operand with no essential category: an unsuffixed literal takes the
   * category of what it is combined with (ADR-052). Anything else with no
   * category is not a number, except what the compiler judges: a C++ header
   * class, which may declare the operator. An opaque handle is a C pointer,
   * which only the comparisons take, as a C string (ADR-006).
   */
  private static uncategorized(
    operand: IOperandType,
    admits: TCategories,
    context: IAnalysisContext,
  ): TRejection | null {
    if (operand.form.kind === "literal") return null;
    // A whole bitmap is its backing integer (ADR-034, owner ruling #2245)
    if (operand.bitmapTypeName !== null) return null;
    const typeName = operand.typeName;
    if (typeName === null) return null;
    if (context.symbols.knownStructs.has(typeName)) return "struct";
    // Not Rule 10.1's, so the compiler judges it, as on main (#2347 review)
    const cpp = context.symbolTable.getCppSymbol(typeName);
    if (cpp?.kind === "class" || cpp?.kind === "struct") return null;
    if (context.program.isOpaqueType(typeName)) {
      return admits === RELATIONAL ? null : "handle";
    }
    // #2531: as the file that declared the operand reads its type
    const header = HeaderReading.of(
      operand,
      typeName,
      OperandTyper.headerReader(context),
    );
    if (header?.namesStruct === true) return "struct";
    return "other";
  }

  /** #1991: reads 1.2's syntax, not the parse tree */
  public analyze(
    program: IProgramSyntax,
    positions: IValuePositions,
  ): IOperatorOperandError[] {
    this.errors = [];
    this.reportedAt.clear();
    const check = new OperatorOperandCheck(this, this.context, positions.sites);

    for (const [expr, enumBeingDeclared] of EnumMemberValue.expressions(
      program,
      this.context.program,
    )) {
      check.checkExpression(expr, enumBeingDeclared);
    }
    for (const site of ProgramAccesses.writes(program)) {
      check.checkAssignment(site);
    }

    return this.errors.sort(SourceOrder.bySpan);
  }

  /** E0807 for a relational chain: its comparison's bool under the next operator (#1373) */
  public addChainError(
    span: ISourceSpan,
    message: string,
    helpText: string,
  ): void {
    if (!this.claim(span)) return;
    this.errors.push({ code: "E0807", span, message, helpText });
  }

  /**
   * ADR-034 (#2583): a compound operator on a field typed by an enum. The
   * field reads as the enum, so this is E0925 as for any enum operand (ADR-017).
   * A field cannot be cast, so the help names the member write.
   */
  public addEnumFieldCompoundError(
    site: IAssignmentSyntax,
    enumType: string,
  ): void {
    const span = site.target.span;
    if (!this.claim(span)) return;
    this.errors.push({
      code: "E0925",
      span,
      declaredAt: BindingSite.ofOperands([site.target], this.context),
      message: `Operator '${site.operator}' is not valid on an enum: field '${site.target.written}' holds a '${enumType}'`,
      helpText: `MISRA C:2012 Rule 10.1: an enum is not a number (ADR-017). Assign the field a member of '${enumType}' instead, e.g. ${site.target.written} <- ${enumType}.<member>.`,
    });
  }

  /** One error per source position; whether this span is still unreported */
  private claim(span: ISourceSpan): boolean {
    const position = `${span.line}:${span.column}`;
    if (this.reportedAt.has(position)) return false;
    this.reportedAt.add(position);
    return true;
  }

  public addError(
    at: TExpression,
    operator: string,
    rejection: TRejection,
    isTarget = false,
  ): void {
    const span = at.span;
    if (!this.claim(span)) return;
    if (rejection === "bool") {
      this.errors.push({
        code: "E0807",
        span,
        message: `Operator '${operator}' is not valid on a bool`,
        helpText:
          "MISRA C:2012 Rule 10.1: a bool is not a number. Use the logical operators " +
          "(&&, ||, !) to combine flags, or '=' / '!=' to compare them.",
      });
      return;
    }
    if (rejection === "floatModulo") {
      this.errors.push({
        code: "E0804",
        span,
        message: "Modulo operator not supported for floating-point types",
        helpText:
          "The % operator only works with integer types. Use fmod() from <math.h> for floating-point remainder.",
      });
      return;
    }
    this.errors.push({
      code: "E0925",
      span,
      declaredAt: BindingSite.ofOperands([at], this.context),
      message: `Operator '${operator}' is not valid on ${NOUNS[rejection]}`,
      // A target cannot be cast, so its help is the written-out form; a C
      // pointer's -- a C string's or a handle's -- is the same whichever side
      // it is on, since no cast makes it a number
      helpText:
        isTarget && rejection !== "cstring" && rejection !== "handle"
          ? "MISRA C:2012 Rule 10.1: a compound target cannot be cast. Write the read and the write out separately, casting the read, e.g. x <- (u8)x * 2."
          : `${OperatorOperandAnalyzer.citation(rejection)}: ${HELP[rejection]}`,
    });
  }

  /**
   * Add a compound-assignment-to-bool error, naming the target as written so
   * the suggested fix is code that can be pasted back (Issue #1183 review:
   * `flags[0] +<- true` used to suggest `flags <- !flags`, which does not
   * compile).
   */
  public addCompoundAssignmentError(target: IAssignmentSyntax["target"]): void {
    this.errors.push({
      code: "E0806",
      span: target.span,
      message: `Compound assignment is not valid on bool '${target.written}' - only '<-' is`,
      helpText: `MISRA C:2012 Rule 10.1: a bool is not a number. To flip it, use '${target.written} <- !${target.written}'.`,
    });
  }
}

export default OperatorOperandAnalyzer;
