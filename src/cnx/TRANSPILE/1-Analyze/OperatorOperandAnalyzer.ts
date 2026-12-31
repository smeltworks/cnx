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
 * A subscript on a C string, an opaque handle or a struct is this rule's too
 * (#1609): on a value that is no array it is a bit index (ADR-007), and none
 * of the three has bits to index. `analyzeSubscripts` judges it, in a step of
 * its own that runs before any rule reads the bits it would be typed as.
 *
 * Which code reports a rejection depends only on what the operand is: a bool
 * is E0807 (a compound's too: `b +<- 1` is `b <- b + 1`, ADR-024), a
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

import AnonymousStructName from "../../utils/AnonymousStructName";
import VisibleMembers from "../../utils/VisibleMembers";
import CompoundAssignmentAnalyzer from "./CompoundAssignmentAnalyzer";
import CompoundValue from "./helpers/CompoundValue";
import type IValueSite from "../../types/IValueSite";
import type IValuePositions from "../../types/IValuePositions";
import type IChainStep from "../../types/IChainStep";
import BindingSite from "../../utils/BindingSite";
import IOperatorOperandError from "./types/IOperatorOperandError";
import ComparisonChain from "../../utils/ComparisonChain";
import OperandTyper from "../../utils/OperandTyper";
import StringOperand from "../../utils/StringOperand";
import EnumMemberValue from "./EnumMemberValue";
import ExpressionNodes from "../../utils/ExpressionNodes";
import ExpressionShape from "../../utils/ExpressionShape";
import RegisterInstance from "../../utils/RegisterInstance";
import SourceOrder from "../../utils/SourceOrder";
import SourceSpanRange from "../../utils/SourceSpanRange";
import type IAnalysisContext from "./types/IAnalysisContext";
import type ISourceSpan from "../../types/ISourceSpan";
import type IOperandType from "../../types/IOperandType";
import type TEssentialCategory from "../../types/TEssentialCategory";
import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import type TBinaryExpression from "../../types/syntax/TBinaryExpression";
import type TExpression from "../../types/syntax/TExpression";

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

/** A value with no number to compute with and no bits to index */
type TPointerOrStruct = "cstring" | "handle" | "struct";

/** A value that takes no subscript at all (#1609, #2612) */
type TSubscriptRejection = TPointerOrStruct | "enum";

/** Why an operand is outside its operator's set, which picks the message */
type TRejection =
  | "bool"
  | "floatModulo"
  | "array"
  | "floating"
  | "character"
  | "enum"
  | "string"
  | TPointerOrStruct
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

/** What to write instead of an operator or a subscript on one of them */
const INSTEAD: Readonly<Record<TPointerOrStruct, string>> = {
  cstring: "Pass it whole to the C functions that take it.",
  handle: "Pass it whole to the C functions that take it.",
  struct: "Use one of its fields.",
};

/** Why one of them has nothing for a subscript to index (#1609) */
const NO_SUBSCRIPT: Readonly<Record<TPointerOrStruct, string>> = {
  cstring: "ADR-046: a C string is the pointer, not its characters.",
  handle:
    "ADR-030: no header defines the struct an opaque handle points to, so it has no elements.",
  struct: "ADR-007: a struct's members are named, not indexed.",
};

/** Why one of them has no bits for a subscript to index (#2612) */
const SUBSCRIPT_HELP: Readonly<Record<TSubscriptRejection, string>> = {
  cstring: `${NO_SUBSCRIPT.cstring} ${INSTEAD.cstring}`,
  handle: `${NO_SUBSCRIPT.handle} ${INSTEAD.handle}`,
  struct: `${NO_SUBSCRIPT.struct} ${INSTEAD.struct}`,
  enum: "ADR-017: an enum is not a number, so a subscript has no bits to index. Cast it to an unsigned type first, e.g. (u32)value.",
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
  cstring: `a C string is a C pointer, and cnx has no pointer arithmetic (ADR-006). ${INSTEAD.cstring}`,
  handle: `an opaque handle is a C pointer, and cnx has no pointer arithmetic (ADR-006). ${INSTEAD.handle}`,
  struct: `a struct is not a number. ${INSTEAD.struct}`,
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
    if (this.targetRejectedElsewhere(level)) return;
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
      this.report(level, i, at, rejection);
    });
  }

  /**
   * Whether `level` is a compound's operation whose target another rule
   * rejects: E0857 for its shape, or E0977/E0886 for a length property
   * (#2079 review round 2). No operand complaint can make that target
   * writable, so it must not be the file's only diagnostic. A field typed by
   * an enum reads as the enum (ADR-034, #2583), so it is this rule's E0925
   */
  private targetRejectedElsewhere(level: TBinaryExpression): boolean {
    if (CompoundValue.of(level, this.sites) === null) return false;
    const target = level.operands[0];
    const enumField =
      OperandTyper.chainOf(target, this.context).steps.at(-1)?.enumField ??
      null;
    return (
      enumField === null &&
      CompoundAssignmentAnalyzer.rejectsTarget(
        target,
        OperandTyper.typeOfTarget(target, this.context),
        this.context,
      )
    );
  }

  /**
   * The enum a rejected target holds, read as an enum operand: a field
   * typed by one (ADR-034, #2583) or a variable of one (ADR-017). Null for
   * any other rejection
   */
  private enumTargetType(
    target: TExpression,
    rejection: TRejection,
  ): { enumType: string; isField: boolean } | null {
    const field =
      OperandTyper.chainOf(target, this.context).steps.at(-1)?.enumField ??
      null;
    if (field !== null) return { enumType: field.enumType, isField: true };
    const typeName =
      rejection === "enum"
        ? (OperandTyper.typeOf(target, this.context)?.typeName ?? null)
        : null;
    return typeName === null ? null : { enumType: typeName, isField: false };
  }

  /**
   * One rejected operand of `level`'s operator `i`. A compound's operation
   * reads its target as its left operand (ADR-024), and a target cannot be
   * cast, so its help writes the assignment out, and an enum target's is
   * the member write
   */
  private report(
    level: TBinaryExpression,
    i: number,
    at: TExpression,
    rejection: TRejection,
  ): void {
    const operator = CompoundValue.writtenOperator(level, i, this.sites);
    const readsTarget =
      i === 0 &&
      at === level.operands[0] &&
      CompoundValue.of(level, this.sites) !== null;
    const held = readsTarget ? this.enumTargetType(at, rejection) : null;
    if (held !== null) {
      this.analyzer.addEnumTargetError(at, operator, held);
      return;
    }
    this.analyzer.addError(at, operator, rejection, readsTarget);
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
  static admits(operator: string, operand: IOperandType | null): boolean {
    const admits = BINARY.get(operator);
    return (
      admits === undefined ||
      OperatorOperandAnalyzer.rejection(operator, admits, operand) === null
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
        );
        if (rejection !== null) return rejection;
      }
      return null;
    }
    // A string -- a C `char[N]` among them -- before its dimensions: under
    // `+` it is concatenation, not an array (ADR-045)
    if (OperatorOperandAnalyzer.isString(operand)) {
      return operator === "+" ? null : "string";
    }
    if (operand.dimensions.length > 0) return "array";
    return OperatorOperandAnalyzer.categoryRejection(operator, admits, operand);
  }

  /** The same for one value that is no `bool`, string or array */
  private static categoryRejection(
    operator: string,
    admits: TCategories,
    operand: IOperandType,
  ): TRejection | null {
    const form = operand.form;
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
      return OperatorOperandAnalyzer.uncategorized(operand, admits);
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
   * A C string, an opaque handle or a struct, whole; null for any other
   * value, an array of them included. No arithmetic, bitwise or shift
   * operator takes one, and no subscript does (ADR-046, ADR-030, ADR-007).
   * The typer names a cnx struct and a header's alike (#1498)
   */
  private static pointerOrStruct(
    operand: IOperandType,
  ): TPointerOrStruct | null {
    if (operand.dimensions.length > 0) return null;
    if (operand.typeName === "cstring") return "cstring";
    if (operand.handleTypeName !== null) return "handle";
    return operand.structTypeName === null ? null : "struct";
  }

  /**
   * An operand with no essential category: an unsuffixed literal takes the
   * category of what it is combined with (ADR-052). Anything else with no
   * category is not a number, except what the compiler judges: a C++ header
   * class, which may declare the operator. A C string and an opaque handle
   * are C pointers, which only the comparisons take (ADR-046, ADR-030).
   */
  private static uncategorized(
    operand: IOperandType,
    admits: TCategories,
  ): TRejection | null {
    if (operand.form.kind === "literal") return null;
    // A whole bitmap is its backing integer (ADR-034, owner ruling #2245)
    if (operand.bitmapTypeName !== null) return null;
    const typeName = operand.typeName;
    if (typeName === null) return null;
    const kind = OperatorOperandAnalyzer.pointerOrStruct(operand);
    if (kind === "struct") return "struct";
    // Not Rule 10.1's, so the compiler judges it, as on main (#2347 review)
    if (operand.cppClass === true) return null;
    // A C pointer, which only the comparisons take
    if (kind !== null) return admits === RELATIONAL ? null : kind;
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
      VisibleMembers.of(this.context),
    )) {
      check.checkExpression(expr, enumBeingDeclared);
    }
    return this.errors.sort(SourceOrder.bySpan);
  }

  /**
   * E0925 for a subscript on a C string, an opaque handle or a struct (#1609),
   * or an enum value (#2612), read or written: the first of each chain, since
   * it leaves no value to index further
   */
  public analyzeSubscripts(program: IProgramSyntax): IOperatorOperandError[] {
    return ExpressionNodes.ofProgram(program)
      .flatMap((expr) => this.subscriptError(expr) ?? [])
      .sort(SourceOrder.bySpan);
  }

  private subscriptError(chain: TExpression): IOperatorOperandError | null {
    if (chain.kind !== "postfix") return null;
    if (!chain.ops.some((op) => op.kind === "subscript")) return null;
    const steps = OperandTyper.chainOf(chain, this.context).steps;
    for (const [at, step] of steps.entries()) {
      // A type named where a value goes is E0897's (`TypeNameValueAnalyzer`)
      if (step.subscript === null || step.beforeNamesType) continue;
      const kind = OperatorOperandAnalyzer.subscriptRejection(
        step.before,
        steps,
        at,
      );
      if (kind === null) continue;
      // `this.` and `global.` take the chain's first `.name`, so the steps
      // are the chain's last operations
      const end = chain.ops.length - steps.length + at;
      const value = ExpressionShape.writtenThrough(chain, end);
      const written = ExpressionShape.writtenThrough(chain, end + 1);
      return {
        code: "E0925",
        span: chain.span,
        declaredAt: BindingSite.ofChain(chain, this.context),
        message: `Subscript '${written}' is not valid on ${NOUNS[kind]}${this.typeClause(value, step.before?.typeName ?? null)}`,
        helpText: SUBSCRIPT_HELP[kind],
      };
    }
    return null;
  }

  /**
   * Why a value takes no subscript: a C string, an opaque handle or a struct
   * (#1609), or an enum value (ADR-017, #2612). A bitmap field typed by an
   * enum is ADR-034's: its bit read is taken from the clamped value, and a
   * write to its bits is E0428 elsewhere.
   */
  private static subscriptRejection(
    before: IOperandType | null,
    steps: readonly IChainStep[],
    at: number,
  ): TSubscriptRejection | null {
    if (before === null) return null;
    const kind = OperatorOperandAnalyzer.pointerOrStruct(before);
    if (kind !== null) return kind;
    if (
      before.dimensions.length > 0 ||
      before.category !== "enum" ||
      before.enumTypeName === null
    ) {
      return null;
    }
    const field =
      steps[at - 1]?.enumField ?? steps[at]?.beforeEnumField ?? null;
    return field === null ? "enum" : null;
  }

  /**
   * `: 'c' is a 'Display.Config'`, the type by its cnx name (#2362). Nothing
   * for a struct a header gives no name, whose only name is its members' text
   * (#2602)
   */
  private typeClause(value: string, typeName: string | null): string {
    if (typeName === null || AnonymousStructName.is(typeName)) return "";
    const name = RegisterInstance.cnxNameOf(this.context.program, typeName);
    return `: '${value}' is a '${name}'`;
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

  /** One error per source position; whether this span is still unreported */
  private claim(span: ISourceSpan): boolean {
    const position = `${span.line}:${span.column}`;
    if (this.reportedAt.has(position)) return false;
    this.reportedAt.add(position);
    return true;
  }

  /**
   * A compound operator on an enum target: a variable of an enum, or a
   * field typed by one (ADR-034, #2583), which reads as the enum. It is
   * E0925 as for any enum operand (ADR-017); a target cannot be cast, so
   * the help names the member write.
   */
  public addEnumTargetError(
    at: TExpression,
    operator: string,
    held: { enumType: string; isField: boolean },
  ): void {
    if (!this.claim(at.span)) return;
    const enumType = held.enumType;
    const named = held.isField ? `field '${at.written}'` : `'${at.written}'`;
    this.errors.push({
      code: "E0925",
      span: at.span,
      declaredAt: BindingSite.ofOperands([at], this.context),
      message: `Operator '${operator}' is not valid on an enum: ${named} holds a '${enumType}'`,
      helpText: `MISRA C:2012 Rule 10.1: an enum is not a number (ADR-017). Assign ${held.isField ? "the field" : "it"} a member of '${enumType}' instead, e.g. ${at.written} <- ${enumType}.<member>.`,
    });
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
      // A target is named as written, so the fix can be pasted back
      // (#1183 review: `flags[0] +<- true` once suggested `flags <- !flags`)
      this.errors.push({
        code: "E0807",
        span,
        message: `Operator '${operator}' is not valid on a bool`,
        helpText: isTarget
          ? `MISRA C:2012 Rule 10.1: a bool is not a number. To flip it, use '${at.written} <- !${at.written}'.`
          : "MISRA C:2012 Rule 10.1: a bool is not a number. Use the logical operators " +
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
}

export default OperatorOperandAnalyzer;
