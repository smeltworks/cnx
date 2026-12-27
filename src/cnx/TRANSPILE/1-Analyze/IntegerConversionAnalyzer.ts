/**
 * ADR-024's values known at compile time: E0868 where a literal, or a value
 * that folds to one, does not fit its integer target, and E0910 where such a
 * value overflows outside a static initializer. Whether a value's TYPE fits
 * its place -- E0869's narrowing and sign change, E0891, E0945 -- is the one
 * type-assignment check's (#1498, `ValidTypeAssignment`).
 *
 * #1618: every position `ValuePositions` names reaches `checkAt` -- a return,
 * an argument, an array element, a field initializer, a ternary's arm -- and
 * a compound assignment lands its target and value combined, so each is
 * checked as a declaration is. Source and target come from `OperandTyper`
 * (#1668): a suffixed literal is its suffix's type, a bit range's const
 * width folds, and a C or C++ header's integer has its width on this target.
 * Every assignment site is read, `for` headers included (#1726).
 */

import type ISourceSite from "../../types/ISourceSite";
import BindingSite from "../../utils/BindingSite";
import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import ProgramAccesses from "../../utils/ProgramAccesses";
import type IAssignmentSyntax from "../../types/syntax/IAssignmentSyntax";
import type TBinaryExpression from "../../types/syntax/TBinaryExpression";
import type TExpressionOf from "../../types/syntax/TExpressionOf";
import type TExpression from "../../types/syntax/TExpression";
import StatementNodes from "../../utils/StatementNodes";
import OperandTyper from "../../utils/OperandTyper";
import CharacterWrite from "../../utils/CharacterWrite";
import type IVariableDeclarationSyntax from "../../types/syntax/IVariableDeclarationSyntax";
import TYPE_WIDTH from "../../types/TYPE_WIDTH";
import invariant from "../../utils/invariant";
import TypeCheckUtils from "../../utils/TypeCheckUtils";
import CompositeType from "../../utils/CompositeType";
import Evaluated from "../../utils/Evaluated";
import StructInitializerType from "./helpers/StructInitializerType";
import ValuePositions from "./helpers/ValuePositions";
import ConstantDiagnostics from "./helpers/ConstantDiagnostics";
import IIntegerConversionError from "./types/IIntegerConversionError";
import type IAnalysisContext from "./types/IAnalysisContext";
import type IValuePositions from "../../types/IValuePositions";
import type IValueSite from "../../types/IValueSite";
import type IValuePosition from "../../types/IValuePosition";
import type IOperandType from "../../types/IOperandType";
import SourceOrder from "../../utils/SourceOrder";
import BitFieldIntegerType from "../../utils/BitFieldIntegerType";
import AdrProvenance from "../../instrumentation/AdrProvenance";
import SafeDivision from "../../utils/SafeDivision";
import NumberPointerConversion from "./helpers/NumberPointerConversion";
import StructConversion from "./helpers/StructConversion";

const INTEGER_LITERAL = /^-?(?:\d+|0[xX][0-9a-fA-F]+|0[bB][01]+)$/;

/** E0868's advice where a target sets the type */
const FIT_THE_TARGET = "Widen the target type, or narrow the value.";

/** E0868's advice in an argument no parameter types (ADR-024, ADR-044) */
const WRITE_ITS_TYPE =
  "No parameter gives this argument a type, so a number in it takes the type beside it, or i32. Write the type you mean on the number, such as 4000000000u32.";

/** ADR-044's rule table for a divisor's cause of E0868 */
const NEGATIVE_DIVISOR = "negative-divisor";

/** What a literal operand must fit: the range, the width, or nothing */
type TLiteralRole = "value" | "bits" | "exempt";

/**
 * The expressions that build a value rather than name one (#1618), and a
 * name: an integer header macro is the unsuffixed literal it expands to
 * (ADR-024, #2424), and a typed name's value is its type's, which E0869
 * judges (`knownText`).
 */
const CONSTANT_FORMS: ReadonlySet<TExpression["kind"]> = new Set([
  "identifier",
  "literal",
  "unary",
  "parenthesized",
  "binary",
]);

type TFold = ReturnType<typeof OperandTyper.constantResultOf>;

class IntegerConversionCheck {
  /**
   * A literal's exact value. BigInt, not parseInt: a u64 bound is past 2^53,
   * where a double stops being exact and `0xFFFFFFFFFFFFFFFF` would round
   * into range.
   */
  static literalValue(text: string): bigint {
    return text.startsWith("-") ? -BigInt(text.slice(1)) : BigInt(text);
  }

  private readonly found: IIntegerConversionError[] = [];

  private readonly positions: ReadonlyMap<TExpression, IValuePosition>;
  private readonly sites: ReadonlyMap<TExpression, IValueSite>;

  public constructor(
    private readonly context: IAnalysisContext,
    walked: IValuePositions,
  ) {
    this.positions = walked.positions;
    this.sites = walked.sites;
  }

  public errors(): IIntegerConversionError[] {
    return this.found;
  }

  public checkDeclaration(declaration: IVariableDeclarationSyntax): void {
    if (!declaration.initializer) return;
    // The declared type as 2.1 settled it, so a C typedef is checked at the
    // integer it names, as an assignment to the variable is (#2721). A whole
    // array's elements are checked where each one lands (#1618).
    const type = this.landingAt(declaration.initializer);
    if (type === null) return;
    const declaredAt = BindingSite.ofSpan(declaration.span, this.context);
    if (!TypeCheckUtils.isInteger(type)) return;
    this.check(type, declaration.initializer, declaredAt);
  }

  /** The values typed by their position: arguments, fields, elements (#1618) */
  public checkExpression(expr: TExpression): void {
    switch (expr.kind) {
      case "postfix":
        this.checkCallArguments(expr);
        this.checkSafeDivisor(expr);
        return;
      case "structInitializer":
        this.checkFields(expr);
        return;
      case "arrayInitializer":
        this.checkElements(expr);
        return;
      case "binary":
        if (expr.level === "equality" || expr.level === "relational") {
          this.checkComparedPointers(expr);
        }
        if (expr.level === "equality") this.checkComparedStructs(expr);
        if (expr.level === "multiplicative") this.checkDivisors(expr);
        return;
      default:
        return;
    }
  }

  /** Each argument of each call in a chain, at its parameter's type */
  private checkCallArguments(expr: TExpressionOf<"postfix">): void {
    for (const op of expr.ops) {
      if (op.kind !== "call") continue;
      for (const argument of op.arguments) this.checkAt(argument);
    }
  }

  /** #1402: each field, declared by the struct the initializer builds */
  private checkFields(expr: TExpressionOf<"structInitializer">): void {
    const struct = StructInitializerType.declarationOf(
      ValuePositions.at(this.positions, expr),
      this.sites.get(expr),
      expr.span,
      this.context,
    );
    for (const field of expr.fields) this.checkAt(field.value, struct);
  }

  /** A list's fill and each element, at the element type */
  private checkElements(expr: TExpressionOf<"arrayInitializer">): void {
    if (expr.fill) this.checkAt(expr.fill);
    for (const element of expr.elements) this.checkAt(element);
  }

  /**
   * ADR-044 "Compile time first": a negative divisor of an unsigned division.
   * No unsigned type holds the divisor or the quotient, so it is judged at
   * the division, wherever its result lands or is read.
   */
  private checkDivisors(level: TBinaryExpression): void {
    const type = CompositeType.integerNameOf(
      Evaluated.operation(level, this.context).type,
    );
    level.operators.forEach((operator, i) => {
      if (operator === "*") return;
      this.checkDivisor(level.operands[i + 1], type, level.operands);
    });
  }

  /** The same divisor given to `safe_div` or `safe_mod` (ADR-051) */
  private checkSafeDivisor(expr: TExpressionOf<"postfix">): void {
    const call = SafeDivision.callOf(expr);
    const given = call === null ? null : SafeDivision.argumentsOf(call.args);
    if (given === null) return;
    const type = CompositeType.integerNameOf(
      Evaluated.division(expr, this.context).type,
    );
    this.checkDivisor(given.divisor, type, [given.numerator, given.divisor]);
  }

  private checkDivisor(
    divisor: TExpression,
    type: string | null,
    operands: readonly TExpression[],
  ): void {
    if (type === null || !TypeCheckUtils.isUnsigned(type)) return;
    const known = OperandTyper.constantResultOf(divisor, this.context);
    if (known.kind !== "value" || known.value >= 0n) return;
    const declaredAt = BindingSite.ofOperands(operands, this.context);
    AdrProvenance.record(
      "044",
      divisor.span,
      NEGATIVE_DIVISOR,
      declaredAt ?? "its-position",
    );
    this.found.push({
      code: "E0868",
      span: divisor.span,
      declaredAt,
      message: `Negative divisor ${known.value} in a division of ${type} values`,
      helpText: `An unsigned type holds no negative values. ${IntegerConversionCheck.signedDividendOf(type)}`,
    });
  }

  /** The signed dividend to write: twice as wide, so it holds each value */
  private static signedDividendOf(type: string): string {
    const width = TYPE_WIDTH[type];
    if (width === 64) {
      return "No signed type holds every u64 value: where this one is never above the i64 maximum, read its bits into an i64 first, as in i64 dividend <- value[0, 64];";
    }
    return `Divide in a signed type: read the value's bits into one first, as in i${width * 2} dividend <- value[0, ${width}];`;
  }

  /**
   * E0971: an equality with a struct on either side (ADR-024). C compares
   * no struct with `==`, of its own type or any other; a relational one is
   * E0925's. Each comparison is reported once, at the first struct.
   */
  private checkComparedStructs(level: TBinaryExpression): void {
    level.operators.forEach((operator, i) => {
      const found = StructConversion.compared(
        level.operands[i],
        operator,
        level.operands[i + 1],
        this.context,
      );
      if (found !== null) this.found.push(found);
    });
  }

  /** E0969: a C pointer compared with a number, either side (ADR-024) */
  private checkComparedPointers(level: TBinaryExpression): void {
    level.operators.forEach((_operator, i) => {
      const pair = [level.operands[i], level.operands[i + 1]];
      for (const [pointer, number] of [pair, [...pair].reverse()]) {
        const held = NumberPointerConversion.heldPointer(
          pointer,
          OperandTyper.typeOf(pointer, this.context),
          this.context,
        );
        if (held === null) continue;
        for (const leaf of NumberPointerConversion.landing(number)) {
          const name = NumberPointerConversion.numberName(
            leaf,
            OperandTyper.typeOf(leaf, this.context),
            this.context,
          );
          if (name === null) continue;
          this.found.push(
            NumberPointerConversion.numberComparedWithPointer(
              leaf,
              name,
              held,
              BindingSite.ofCName(held.declared, this.context),
              this.context,
            ),
          );
        }
      }
    });
  }

  /**
   * Every integer rule, for a value at the type its position
   * gives it: a return value, an argument, a field, an element (#1618)
   */
  public checkAt(value: TExpression, declaredAt?: ISourceSite): void {
    // The type 2.1 settled for the site, so a C typedef is judged as the type
    // it names, as its u8 twin is (#2721)
    const type = this.landingAt(value);
    if (type === null) {
      this.checkUntypedArgument(value);
    } else if (TypeCheckUtils.isInteger(type)) {
      this.check(type, value, declaredAt);
    }
  }

  /**
   * ADR-024 "Positions without a destination": a literal of an argument no
   * parameter types takes the type 2.1 evaluates it at, and must fit it
   */
  private checkUntypedArgument(value: TExpression): void {
    const type = Evaluated.untypedArgument(value, this.context);
    if (typeof type === "string") {
      this.check(type, value, undefined, WRITE_ITS_TYPE);
    }
  }

  /**
   * Where one value lands, from its site's destination: null where a whole
   * array lands, whose elements are judged each where it lands (#1618), and
   * where the site sets no type. An element's destination carries the
   * array's sizes; a whole C array typedef's (`Buf`) carries them unwritten.
   */
  private landingAt(value: TExpression): string | null {
    const typing = ValuePositions.destinationOf(this.sites, value);
    if (typing === null) return null;
    if (typing.dimensions.length === 0) {
      return IntegerConversionCheck.landingOf(typing);
    }
    // A value in a list lands as one element of the array the list builds
    const position = ValuePositions.at(this.positions, value);
    const landing = ValuePositions.landingOf(typing, position);
    return position.listDepth > 0 && landing.dimensions.length === 0
      ? IntegerConversionCheck.landingOf(landing)
      : null;
  }

  /**
   * The type a destination judges a value as: a C typedef's is the type it
   * names (#2721), and a header bit-field's or a bitmap field's is the
   * integer holding it (ADR-072 rulings 17 and 19)
   */
  private static landingOf(typing: IOperandType): string {
    return BitFieldIntegerType.of(typing);
  }

  /** An assignment statement, or a `for` loop's init or update */
  public checkSite(site: IAssignmentSyntax): void {
    if (this.checkCharacterAt(site)) return;
    const target = site.target;
    // A bit range or a slice is a window into its target: a value lands in
    // it as one value of the element type, whatever the window's size, and
    // ADR-007 judges its width, not the integer rules below. The walk
    // decided it from the last step: `arr[0, 2][1]` writes one element
    const window = ValuePositions.windowOf(this.sites, site) !== null;
    if (window) return;
    const targetTyping = ValuePositions.assignedTo(this.sites, site);
    if (targetTyping === null) return;
    const targetType = IntegerConversionCheck.landingOf(targetTyping);
    if (!TypeCheckUtils.isInteger(targetType)) return;
    const declaredAt = BindingSite.ofChain(target, this.context);
    // ADR-024: a compound's value is its operation, `y op b`, which lands
    // in `y` as the plain form's does
    this.check(targetType, site.value, declaredAt);
  }

  /**
   * A value known at compile time lands as a lone literal does: one that does
   * not fit the target is E0868, however it is built. ADR-044's clamp is for
   * runtime values only, so `u8 a +<- 300`, `a <- a + 300` and
   * `a +<- (100 + 200)` are errors (#1618). The one evaluator,
   * `OperandTyper.constantResultOf`, decides what is known, a bound name's
   * value included: `-(128)` is -128, and `u32 x <- BIG * BIG` overflows.
   * A ternary is two arms unless its condition folds too.
   */
  private checkLiteralLeaves(
    target: string,
    value: TExpression,
    role: TLiteralRole,
    declaredAt: ISourceSite | undefined,
    helpText: string,
  ): void {
    const roles = new Map<TExpression, TLiteralRole>([[value, role]]);
    // The range a `+ - *` literal must fit: the narrower of the target and
    // the type its level's arithmetic happens at, since the clamp acts there
    // (ADR-044): `u32 r <- b + 300` clamps 300 at u8
    const ranges = new Map<TExpression, string>([[value, target]]);
    const folds = new Map<TExpression, TFold | null>();
    const stored = role === "value" ? this.boundedFoldOf(value, target) : null;
    const fold = (expr: TExpression): TFold | null => {
      if (!folds.has(expr)) {
        folds.set(
          expr,
          CONSTANT_FORMS.has(expr.kind)
            ? expr === value && stored !== null
              ? stored
              : this.foldAt(target, expr, roles.get(expr) ?? "value")
            : null,
        );
      }
      return folds.get(expr)!;
    };
    const isLeaf = (expr: TExpression): boolean => {
      const inherited = roles.get(expr) ?? "value";
      const range = ranges.get(expr) ?? target;
      for (const child of IntegerConversionCheck.children(expr)) {
        ranges.set(child, this.levelRange(expr, range));
      }
      if (expr.kind === "binary") {
        IntegerConversionCheck.assignRoles(expr, roles, inherited);
      } else if (expr.kind === "parenthesized") {
        roles.set(expr.expression, inherited);
      } else if (expr.kind === "unary") {
        roles.set(expr.operand, inherited);
      }
      const result = fold(expr);
      return result?.kind === "value" || result?.kind === "overflow";
    };
    for (const leaf of OperandTyper.valueLeafExpressions(value, isLeaf)) {
      const leafRole = roles.get(leaf) ?? "value";
      if (leafRole === "exempt") continue;
      const text = this.knownText(target, leaf, fold(leaf), declaredAt);
      if (text === null) continue;
      if (leafRole === "bits") {
        this.checkBits(target, text, leaf, declaredAt);
      } else {
        this.checkLiteral(
          ranges.get(leaf) ?? target,
          text,
          leaf,
          declaredAt,
          helpText,
        );
      }
    }
  }

  /** The expressions a value's leaf walk can descend to */
  private static children(expr: TExpression): readonly TExpression[] {
    switch (expr.kind) {
      case "binary":
        return expr.operands;
      case "ternary":
        return [expr.whenTrue, expr.whenFalse];
      case "parenthesized":
        return [expr.expression];
      case "unary":
        return [expr.operand];
      default:
        return [];
    }
  }

  /** A `+ - *` level narrows the range to the type it is computed at */
  private levelRange(expr: TExpression, range: string): string {
    if (
      expr.kind !== "binary" ||
      (expr.level !== "additive" && expr.level !== "multiplicative")
    ) {
      return range;
    }
    const level = CompositeType.integerNameOf(
      Evaluated.operation(expr, this.context).type,
    );
    return level !== null && TYPE_WIDTH[level] < TYPE_WIDTH[range]
      ? level
      : range;
  }

  /**
   * What a literal operand must fit, by the operators beside it (#1618):
   * one of `+ - *` its target's range, since clamp or wrap would act on a
   * known value; one of `| ^` its target's width, since bits past it would be
   * dropped. A literal of `&`, or a `/` or `%` divisor, does not decide
   * whether the result overflows (`b & 0x1FF`, `b / 300`): nothing to catch.
   */
  private static roleOf(
    before: string | null,
    after: string | null,
  ): TLiteralRole {
    const beside = [before, after];
    if (beside.includes("&") || before === "/" || before === "%") {
      return "exempt";
    }
    return beside.includes("|") || beside.includes("^") ? "bits" : "value";
  }

  private static assignRoles(
    expr: Extract<TExpression, { kind: "binary" }>,
    roles: Map<TExpression, TLiteralRole>,
    inherited: TLiteralRole,
  ): void {
    // Inside an exempt operand, only a `+ - *` level hands its literal to a
    // clamp or a wrap; any other level stays exempt with its parent
    const arithmetic =
      expr.level === "additive" || expr.level === "multiplicative";
    expr.operands.forEach((operand, index) => {
      roles.set(
        operand,
        inherited === "exempt" && !arithmetic
          ? "exempt"
          : IntegerConversionCheck.roleOf(
              expr.operators[index - 1] ?? null,
              expr.operators[index] ?? null,
            ),
      );
    });
  }

  /** E0868 for a bit pattern wider than its target: `u8 a <- b | 0x100` */
  private checkBits(
    target: string,
    text: string,
    at: TExpression,
    declaredAt: ISourceSite | undefined,
  ): void {
    const value = IntegerConversionCheck.literalValue(text);
    const width = TYPE_WIDTH[target];
    const fits =
      value >= 0n
        ? value < 1n << BigInt(width)
        : value >= -(1n << BigInt(width - 1));
    if (!fits) {
      this.found.push({
        code: "E0868",
        span: at.span,
        declaredAt,
        message: `Value ${text} has bits outside ${target}'s ${width} bits`,
        helpText: "Widen the target type, or drop the bits it cannot hold.",
      });
    }
  }

  /**
   * A leaf's known value as literal text, or null when it is not known. A
   * value-role fold runs at the target's width, and an overflow there is a
   * known value that does not fit: `u32 x <- 0x10000 * 0x10000` (#1618).
   */
  private knownText(
    target: string,
    leaf: TExpression,
    result: TFold | null,
    declaredAt: ISourceSite | undefined,
  ): string | null {
    const literal = IntegerConversionCheck.integerLiteralText(leaf);
    if (literal !== null || result === null) return literal;
    if (result.kind === "overflow") {
      this.found.push({
        code: "E0910",
        span: leaf.span,
        declaredAt: BindingSite.ofOperands([leaf], this.context) ?? declaredAt,
        message: `Value overflows ${result.typeName} at compile time: ${ConstantDiagnostics.OVERFLOW_CAUSE}`,
        helpText: ConstantDiagnostics.OVERFLOW_HELP,
      });
      return null;
    }
    // A typed value's range is its type's, which E0869 judges
    const judged =
      result.kind === "value" &&
      (result.typeName === null || result.typeName === target);
    return judged ? String(result.value) : null;
  }

  /**
   * ADR-044 (#2602): the fold 2.1 made of a value stored into a bounded
   * place, or passed to a bounded parameter, at that place's type -- the
   * fold `foldAt` would make of it here, so it is read rather than made
   * twice. Null for any other value, which `foldAt` folds until #1754 has
   * 2.1 fold every stored value.
   */
  private boundedFoldOf(value: TExpression, target: string): TFold | null {
    const stored =
      Evaluated.boundedStores(this.context).get(value) ??
      Evaluated.boundedArguments(this.context).get(value);
    if (stored === undefined) return null;
    invariant(
      stored.destination.typeName === target,
      "2.1 folded a bounded store at the type it lands as",
    );
    return stored.folded;
  }

  /** The one fold: a value-role operand at the target's width (#1618) */
  private foldAt(target: string, expr: TExpression, role: TLiteralRole): TFold {
    return OperandTyper.constantResultOf(
      expr,
      this.context,
      role === "value" ? target : null,
    );
  }

  /**
   * E0928: the characters of a `string<N>` take a character, a string E0864
   * fits into them, or an integer split into bytes (ADR-045, #1748, #2373,
   * #2385). Any other value is MISRA C:2012 Rule 10.3's write across
   * essential type categories. True when reported.
   */
  private checkCharacterAt(site: IAssignmentSyntax): boolean {
    if (site.compound !== null) return false;
    const write = CharacterWrite.of(site.target, site.value, this.context);
    if (write !== "other") return false;
    this.found.push({
      code: "E0928",
      span: site.value.span,
      message: `A value that is not a character, a string or an integer cannot be written into a string's characters: '${site.value.written}'`,
      helpText:
        "The characters of a string<N> take a character, a string that fits them, or an integer split into bytes (ADR-045)",
    });
    return true;
  }

  /**
   * A cast lands its operand in the type it names, read as the typer reads
   * it: a header's `uint8_t`, or a typedef of one, is the integer the header
   * declares, as it is in a declaration, not a name to skip (ADR-024)
   */
  private check(
    target: string,
    value: TExpression,
    declaredAt: ISourceSite | undefined,
    helpText: string = FIT_THE_TARGET,
  ): void {
    const text = IntegerConversionCheck.integerLiteralText(value);
    if (text !== null) {
      this.checkLiteral(target, text, value, declaredAt, helpText);
      return;
    }
    const ternary = IntegerConversionCheck.ternaryOf(value);
    if (ternary !== null) {
      this.check(target, ternary.whenTrue, declaredAt, helpText);
      this.check(target, ternary.whenFalse, declaredAt, helpText);
      return;
    }
    this.checkLiteralLeaves(target, value, "value", declaredAt, helpText);
  }

  /** The ternary a value is, past its parentheses: each arm lands (ADR-022) */
  private static ternaryOf(
    value: TExpression,
  ): Extract<TExpression, { kind: "ternary" }> | null {
    if (value.kind === "parenthesized") {
      return IntegerConversionCheck.ternaryOf(value.expression);
    }
    return value.kind === "ternary" ? value : null;
  }

  /** An integer literal, or a minus over one, as one token: `-1`, `0xFF` */
  private static integerLiteralText(value: TExpression): string | null {
    const negated = value.kind === "unary" && value.operator === "-";
    const literal = negated ? value.operand : value;
    if (literal.kind !== "literal") return null;
    const text = negated ? `-${literal.text}` : literal.text;
    return INTEGER_LITERAL.test(text) ? text : null;
  }

  private checkLiteral(
    target: string,
    text: string,
    at: TExpression,
    declaredAt: ISourceSite | undefined,
    helpText: string,
  ): void {
    const value = IntegerConversionCheck.literalValue(text);

    if (TypeCheckUtils.isUnsigned(target) && value < 0n) {
      this.found.push({
        code: "E0868",
        span: at.span,
        declaredAt,
        message: `Negative value ${text} cannot be assigned to unsigned type ${target}`,
        helpText: `An unsigned type holds no negative values; use a signed type such as i${TYPE_WIDTH[target]}.`,
      });
      return;
    }
    const range = TypeCheckUtils.integerRange(target);
    invariant(range, `every caller checks that ${target} is an integer`);
    const [min, max] = range;
    if (value < min || value > max) {
      this.found.push({
        code: "E0868",
        span: at.span,
        declaredAt,
        message: `Value ${text} exceeds ${target} range (${min} to ${max})`,
        helpText,
      });
    }
  }
}

class IntegerConversionAnalyzer {
  constructor(private readonly context: IAnalysisContext) {}

  /** #1991: reads 1.2's syntax, not the parse tree */
  public analyze(
    program: IProgramSyntax,
    positions: IValuePositions,
  ): IIntegerConversionError[] {
    const check = new IntegerConversionCheck(this.context, positions);
    for (const { declaration } of program.members) {
      for (const statement of StatementNodes.in(declaration)) {
        if (statement.kind === "return" && statement.value) {
          check.checkAt(statement.value);
        }
      }
    }
    ProgramAccesses.checkEverything(program, check);
    return check.errors().sort(SourceOrder.bySpan);
  }
}

export default IntegerConversionAnalyzer;
