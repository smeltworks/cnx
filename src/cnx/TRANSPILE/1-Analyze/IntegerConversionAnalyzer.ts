/**
 * ADR-024 integer conversions: E0868, E0869 and E0891, and E0910 where a
 * value known at compile time overflows outside a static initializer; E0945
 * where a value crosses essential type categories (MISRA C:2012 Rule 10.3).
 *
 * #1322. Six rules across `TypeResolver` and `CodeGenerator`, reached through
 * three entry points -- a declaration's initializer, an assignment, a cast --
 * and two rethrow WRAPPERS that caught the message and prefixed `${line}:${col}`
 * onto it. The wrappers are why the assignment fixtures already showed a real
 * position while the cast fixtures showed `1:0`: the same rule, smuggling its
 * position through the message on one path and not the other.
 *
 * ## The rule, once
 *
 * A literal must fit the target's range. A non-literal integer source must not
 * be wider than the target, and must agree with it on signedness. That is the
 * whole of it, whichever of the three spellings reaches it -- which is why it
 * is one analyzer with three listener methods rather than three checks.
 *
 * #1618: those three were not the only places a value lands. Every position
 * `ValuePositions` names reaches `checkAt` -- a return, an argument, an array
 * element, a field initializer, a ternary's arm -- and a compound assignment
 * lands its target and value combined, so each is checked as a declaration is.
 *
 * ## A bit extraction is typed by its width
 *
 * A lone bit extraction, `large[0, 8]`, is ADR-024's explicit reinterpret --
 * the escape hatch the rule tells the author to use. It carries no sign and
 * no essential type category, so neither E0868 nor E0945 judges it, but it
 * is judged by the bits it takes (ADR-072 ruling 18): `large[0, 8]` lands in
 * a `u8` and is E0869 at a 3-bit field. A composite's integer type is the
 * one 2.1 evaluated it at (#1754), settled by `CompositeType.integerOf` over
 * its value leaves -- category from the first integer operand, width from
 * the widest -- the one rule 2.2 sizes its clamp helper by (#1668).
 *
 * ## Two holes codegen had, both closed
 *
 * A COMPOSITE source was typed on a declaration and not on an assignment, and
 * an assignment was checked against the ROOT variable's declared type rather
 * than the type the value actually lands in. The second is the sharper one:
 * `c.col <- wide` emitted `c.col = wide;`, a u32 truncated into a u8 field with
 * no diagnostic, because the lookup found `c` -- a struct -- and skipped.
 * Reading the chain to the field is what ADR-036's bounds rule already did,
 * so both holes closed by asking the question that was already being asked
 * next door -- now the one operand typer's `typeOfTarget` (#1668).
 *
 * ## A third hole this closes
 *
 * `u8 narrow <- this.wide;` inside a scope compiled clean, while the identical
 * line at top level was rejected -- codegen's text-keyed lookup did not resolve
 * the `this.` spelling, so the source read as untyped and untyped never
 * rejects. The lexical frames resolve it, so the rule now holds in the scope
 * contexts too. Measured against the corpus before relying on it.
 *
 * ## Typed by the one operand typer (#1668)
 *
 * Source and target come from `OperandTyper`, so a suffixed literal is its
 * suffix's type (`u8 x <- 300u16` narrows), `-w` is `w`'s type, a cast inside
 * a composite counts at the type it names, a bit range's const width folds,
 * and a C or C++ header's integer -- a source, or the field a value lands in
 * -- has its width on this target. Every assignment site is read, `for`
 * headers included (#1726).
 */

import BitFieldText from "../../utils/BitFieldText";
import type TEssentialCategory from "../../types/TEssentialCategory";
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
import ExpressionShape from "../../utils/ExpressionShape";
import type IVariableDeclarationSyntax from "../../types/syntax/IVariableDeclarationSyntax";
import TYPE_WIDTH from "../../types/TYPE_WIDTH";
import invariant from "../../utils/invariant";
import TypeCheckUtils from "../../utils/TypeCheckUtils";
import CompositeType from "../../utils/CompositeType";
import Evaluated from "../../utils/Evaluated";
import CompoundOperator from "../../utils/CompoundOperator";
import BinaryOperator from "../../utils/BinaryOperator";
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
import NumberPointerConversion from "./helpers/NumberPointerConversion";
import StructConversion from "./helpers/StructConversion";

const INTEGER_LITERAL = /^-?(?:\d+|0[xX][0-9a-fA-F]+|0[bB][01]+)$/;

/** How each essential category is named in E0945's message */
const CATEGORY_NAME: Record<TEssentialCategory, string> = {
  signed: "a signed integer",
  unsigned: "an unsigned integer",
  floating: "a floating",
  boolean: "a bool",
  enum: "an enum",
  character: "a character",
  none: "an untyped",
};

/** E0945's help for each category an integer target does not take */
const INTO_INTEGER: Partial<
  Record<TEssentialCategory, (asNumber: string) => string>
> = {
  boolean: () =>
    "A bool is not a number (ADR-024); write the number it stands for: (value = true) ? 1 : 0",
  character: (asNumber) =>
    `Cast the character to say it is a number: ${asNumber} (ADR-024)`,
  enum: (asNumber) =>
    `Cast the enum value to say it is a number: ${asNumber} (ADR-024)`,
};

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

/**
 * Where a value lands: the type it is judged at and the bits that hold it,
 * read from the destination 2.1's walk decided for its site (#1754)
 */
type TLanding = {
  readonly type: string;
  readonly width: number;
  readonly typing: IOperandType;
};

/**
 * What a source converts from: the bits it carries, whether they are
 * signed -- null for a bit extraction, the explicit reinterpret, whose sign
 * is not judged -- and how a message names it.
 */
type TSource = {
  readonly width: number;
  readonly signed: boolean | null;
  readonly name: string;
};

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
    if (this.checkStringsAt(declaration.initializer)) return;
    if (this.checkPointerAt(declaration.initializer)) return;
    if (this.checkStructAt(declaration.initializer)) return;
    // The declared type as 2.1 settled it, so a C typedef is checked at the
    // integer it names, as an assignment to the variable is (#2721). A whole
    // array's elements are checked where each one lands (#1618).
    const landing = this.landingAt(declaration.initializer);
    if (landing === null) return;
    const declaredAt = BindingSite.ofSpan(declaration.span, this.context);
    if (landing.type === "bool") {
      this.checkBoolean(declaration.initializer, declaredAt);
      return;
    }
    if (!TypeCheckUtils.isInteger(landing.type)) return;
    this.check(
      landing.type,
      declaration.initializer,
      true,
      declaredAt,
      landing.width,
    );
  }

  /** The values typed by their position: arguments, fields, elements (#1618) */
  public checkExpression(expr: TExpression): void {
    switch (expr.kind) {
      case "postfix":
        this.checkCallArguments(expr);
        return;
      case "structInitializer":
        this.checkFields(expr);
        return;
      case "arrayInitializer":
        this.checkElements(expr);
        return;
      case "cast":
        this.checkCast(expr);
        return;
      case "binary":
        if (expr.level === "equality" || expr.level === "relational") {
          this.checkComparedPointers(expr);
        }
        if (expr.level === "equality") this.checkComparedStructs(expr);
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
   * E0914, then every integer rule, for a value at the type its position
   * gives it: a return value, an argument, a field, an element (#1618)
   */
  public checkAt(value: TExpression, declaredAt?: ISourceSite): void {
    if (this.checkStringsAt(value)) return;
    if (this.checkPointerAt(value)) return;
    if (this.checkStructAt(value)) return;
    // The type 2.1 settled for the site, so a C typedef is judged as the type
    // it names, as its u8 twin is (#2721)
    const landing = this.landingAt(value);
    if (landing === null) return;
    if (landing.type === "bool") this.checkBoolean(value, declaredAt);
    if (TypeCheckUtils.isInteger(landing.type)) {
      this.check(landing.type, value, true, declaredAt, landing.width);
    }
  }

  /**
   * Where one value lands, from its site's destination: null where a whole
   * array lands, whose elements are judged each where it lands (#1618), and
   * where the site sets no type. An element's destination carries the
   * array's sizes; a whole C array typedef's (`Buf`) carries them unwritten.
   */
  private landingAt(value: TExpression): TLanding | null {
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

  /** Where a value lands in a window -- one element, whatever its size */
  private landingInWindow(value: TExpression): TLanding | null {
    const typing = ValuePositions.destinationOf(this.sites, value);
    return typing === null ? null : IntegerConversionCheck.landingOf(typing);
  }

  /**
   * The type a destination judges a value as, and the bits it holds: a C
   * typedef's is the type it names (#2721), and a header bit-field or a
   * bitmap field holds its own width, which the integer holding it is wider
   * than (ADR-072 rulings 17 and 19)
   */
  private static landingOf(typing: IOperandType): TLanding {
    const type = BitFieldIntegerType.of(typing);
    return { type, width: typing.bitWidth ?? TYPE_WIDTH[type], typing };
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
    if (this.checkStringAt(site.value, window)) return;
    if (this.writesWholeString(site) && this.checkNonStringAt(site.value)) {
      return;
    }
    if (window) return;
    if (site.operator === "<-" && this.checkPointerAt(site.value)) return;
    const targetTyping = ValuePositions.assignedTo(this.sites, site);
    if (targetTyping === null) return;
    if (
      site.operator === "<-" &&
      this.reportStructs(site.value, targetTyping)
    ) {
      return;
    }
    const landing = IntegerConversionCheck.landingOf(targetTyping);
    const targetType = landing.type;
    if (targetType === "bool" && site.operator === "<-") {
      this.checkBoolean(site.value, BindingSite.ofChain(target, this.context));
      return;
    }
    if (!TypeCheckUtils.isInteger(targetType)) return;
    const targetWidth = landing.width;
    const declaredAt = BindingSite.ofChain(target, this.context);
    if (site.operator === "<-") {
      this.check(targetType, site.value, true, declaredAt, targetWidth);
      return;
    }
    this.checkCompound(targetType, site, declaredAt);
  }

  /**
   * ADR-024: `y op<- b` is `y <- y op b`, so what lands in `y` is the
   * composite of the two, typed as any composite is. A shift's count is no
   * leaf of it, so `y <<<- n` lands `y`'s own type.
   */
  private checkCompound(
    targetType: string,
    site: IAssignmentSyntax,
    declaredAt: ISourceSite | undefined,
  ): void {
    const binary = CompoundOperator.binaryOf(site.operator);
    const shift = BinaryOperator.isShift(binary);
    const integer = CompositeType.integerNameOf(
      Evaluated.compound(site, this.context).type,
    );
    const source =
      integer === null ? null : IntegerConversionCheck.named(integer);
    if (!shift) {
      this.checkLiteralLeaves(
        targetType,
        site.value,
        IntegerConversionCheck.roleOf(binary, null),
        declaredAt,
      );
    }
    if (source !== null) {
      this.checkConversion(targetType, source, site.value, "assign");
    }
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
        this.checkLiteral(ranges.get(leaf) ?? target, text, leaf, declaredAt);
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
    if (site.operator !== "<-") return false;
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

  /** E0914, then E0923: a string lands only in a string, and only a string does */
  private checkStringsAt(value: TExpression): boolean {
    return this.checkStringAt(value) || this.checkNonStringAt(value);
  }

  /**
   * E0923: a value that is not a string at a position that types it one
   * string<N> (ADR-045, #1634) -- whatever it is, as `OperandTyper.isStringValue`
   * decides. True when reported. Unreported, it reached the string copy, which
   * takes the value as an address. A string array's list element is E0866's
   * (ADR-035, #2195), which takes only a string literal there.
   */
  private checkNonStringAt(value: TExpression): boolean {
    const position = ValuePositions.at(this.positions, value);
    if (position.listDepth > 0) return false;
    const target = StructInitializerType.valueTypeAt(position);
    if (target === null || !TypeCheckUtils.isSizedStringName(target)) {
      return false;
    }
    if (OperandTyper.isStringValue(value, this.context) !== false) {
      return false;
    }
    this.found.push({
      code: "E0923",
      span: value.span,
      message: `A value that is not a string cannot be assigned to ${target}: '${value.written}'`,
      helpText:
        "A string<N> holds only a string (ADR-045): a literal, another string<N>, a concatenation, a substring or a C string",
    });
    return true;
  }

  /**
   * E0969 (ADR-024, ADR-046): a number where the value lands in a C handle,
   * or a handle where it lands in a number. True when reported, so the value
   * is not judged again as a number.
   */
  private checkPointerAt(value: TExpression): boolean {
    const landing = this.landingAt(value);
    return landing !== null && this.reportPointers(value, landing.typing);
  }

  /**
   * E0971 (ADR-024): a value of another type where a struct goes, or a
   * struct where a number or a handle goes. True when reported, so the value
   * is not judged again as a number.
   */
  private checkStructAt(value: TExpression): boolean {
    const landing = this.landingAt(value);
    return landing !== null && this.reportStructs(value, landing.typing);
  }

  /** E0971 for each value `value` lands as in `destination`; true when any */
  private reportStructs(
    value: TExpression,
    destination: IOperandType,
  ): boolean {
    const found = this.structErrors(value, destination);
    this.found.push(...found);
    return found.length > 0;
  }

  /** E0971 into a struct place, or out of a struct into a number or a handle */
  private structErrors(
    value: TExpression,
    destination: IOperandType,
  ): IIntegerConversionError[] {
    if (StructConversion.structOf(destination, this.context) !== null) {
      return StructConversion.intoStruct(value, destination, this.context);
    }
    const place = this.placeName(destination);
    return place === null
      ? []
      : StructConversion.outOfStruct(value, place, this.context);
  }

  /**
   * How a message names a place a struct does not convert to: `u32`,
   * `Dev handle`, or `Full pointer` for a variable C holds through a pointer
   */
  private placeName(destination: IOperandType): string | null {
    const pointer = NumberPointerConversion.pointerPlace(
      destination,
      this.context,
    );
    if (pointer !== null) return pointer.text;
    return IntegerConversionCheck.isScalar(destination)
      ? IntegerConversionCheck.landingOf(destination).type
      : null;
  }

  /** E0969 for each value `value` lands as in `destination`; true when any */
  private reportPointers(
    value: TExpression,
    destination: IOperandType,
  ): boolean {
    // A place C holds a pointer in is no number, whatever cnx spells it as
    const pointer = NumberPointerConversion.pointerPlace(
      destination,
      this.context,
    );
    const numberType =
      pointer === null && IntegerConversionCheck.isScalar(destination)
        ? IntegerConversionCheck.landingOf(destination).type
        : null;
    if (pointer === null && numberType === null) return false;
    const found = NumberPointerConversion.landing(value).flatMap((leaf) => {
      const typed = OperandTyper.typeOf(leaf, this.context);
      const number = NumberPointerConversion.numberName(
        leaf,
        typed,
        this.context,
      );
      if (pointer !== null && number !== null) {
        return [
          NumberPointerConversion.numberAtPointer(
            leaf,
            number,
            NumberPointerConversion.writtenAt(pointer.text),
            BindingSite.ofCName(pointer.declared, this.context),
            this.context,
          ),
        ];
      }
      const held =
        numberType === null
          ? null
          : NumberPointerConversion.heldPointer(leaf, typed, this.context);
      if (numberType !== null && held !== null) {
        return [
          NumberPointerConversion.handleAtNumber(
            leaf,
            held.text,
            numberType,
            BindingSite.ofCName(held.declared, this.context),
          ),
        ];
      }
      return [];
    });
    this.found.push(...found);
    return found.length > 0;
  }

  /** Whether the write lands one whole string<N>, by the copy's own rule */
  private writesWholeString(site: IAssignmentSyntax): boolean {
    return OperandTyper.stringCopyCapacity(site.target, this.context) !== null;
  }

  /**
   * E0914: a string value at a position that types it a cnx scalar -- an
   * integer, a float, a bool, an enum or a bitmap. True when reported, so the
   * value is not judged again as a number.
   */
  private checkStringAt(value: TExpression, window = false): boolean {
    const landing = window
      ? this.landingInWindow(value)
      : this.landingAt(value);
    const scalar =
      landing !== null && IntegerConversionCheck.isScalar(landing.typing);
    // The message names the type as the author wrote it: a scope's enum by
    // its own name, not its C name
    const position = ValuePositions.at(this.positions, value);
    if (!this.landsString(value)) return false;
    if (!scalar) return false;
    const target = StructInitializerType.valueTypeAt(position) ?? landing.type;
    this.found.push({
      code: "E0914",
      span: value.span,
      message: `A string value cannot be assigned to ${target}: '${value.written}'`,
      helpText:
        "A string lands only in a string<N> (ADR-045); a u8 array may be initialized by a string literal (ADR-035)",
    });
    return true;
  }

  /**
   * Every cnx type that holds one value and is not a string: an integer, a
   * float, a bool, an enum or a bitmap, as the destination 2.1 settled says
   */
  private static isScalar(typing: IOperandType): boolean {
    const type = BitFieldIntegerType.of(typing);
    return (
      TypeCheckUtils.isInteger(type) ||
      TypeCheckUtils.isFloat(type) ||
      type === "bool" ||
      typing.enumTypeName !== null ||
      typing.bitmapTypeName !== null
    );
  }

  /**
   * Whether a string is what lands: the value itself, the one it
   * parenthesizes, or either arm of a ternary -- each arm lands in the target
   */
  private landsString(value: TExpression): boolean {
    if (value.kind === "parenthesized") {
      return this.landsString(value.expression);
    }
    if (value.kind === "ternary") {
      return (
        this.landsString(value.whenTrue) || this.landsString(value.whenFalse)
      );
    }
    return (
      ExpressionShape.isStringLiteral(value) ||
      OperandTyper.isScalarString(OperandTyper.typeOf(value, this.context))
    );
  }

  /**
   * A cast lands its operand in the type it names, read as the typer reads
   * it: a header's `uint8_t`, or a typedef of one, is the integer the header
   * declares, as it is in a declaration, not a name to skip (ADR-024)
   */
  private checkCast(cast: Extract<TExpression, { kind: "cast" }>): void {
    const typing = OperandTyper.typeOf(cast, this.context);
    if (typing === null) return;
    // ADR-024: no cast converts between a number and a pointer
    if (this.reportPointers(cast.operand, typing)) return;
    const toStruct = StructConversion.castToStruct(cast, typing, this.context);
    if (toStruct !== null) {
      this.found.push(toStruct);
      return;
    }
    if (this.reportStructs(cast.operand, typing)) return;
    const landing = IntegerConversionCheck.landingOf(typing);
    if (!TypeCheckUtils.isInteger(landing.type)) return;
    const source = this.conversionSource(cast.operand, false);
    if (source === null) return;
    this.checkConversion(landing.type, source, cast, "cast", landing.width);
  }

  private check(
    target: string,
    value: TExpression,
    typeComposites: boolean,
    declaredAt: ISourceSite | undefined,
    width: number = TYPE_WIDTH[target],
  ): void {
    const text = IntegerConversionCheck.integerLiteralText(value);
    if (text !== null) {
      this.checkLiteral(target, text, value, declaredAt);
      return;
    }
    if (this.checkFloating(target, value)) return;
    const ternary = IntegerConversionCheck.ternaryOf(value);
    if (ternary !== null) {
      this.check(target, ternary.whenTrue, typeComposites, declaredAt, width);
      this.check(target, ternary.whenFalse, typeComposites, declaredAt, width);
      return;
    }
    if (this.checkCategory(target, value, declaredAt, width)) return;
    this.checkLiteralLeaves(target, value, "value", declaredAt);
    const source = this.conversionSource(value, typeComposites);
    if (source !== null) {
      this.checkConversion(target, source, value, "assign", width);
    }
  }

  /**
   * E0945: MISRA C:2012 Rule 10.3 -- an integer takes no Boolean, character
   * or enum value (ADR-024, #2372). True when reported. At a field narrower
   * than its storage type the help takes the field's bits as well, since the
   * cast alone is E0869 there.
   */
  private checkCategory(
    target: string,
    value: TExpression,
    declaredAt: ISourceSite | undefined,
    width: number = TYPE_WIDTH[target],
  ): boolean {
    const t = IntegerConversionCheck.categorized(value, this.context);
    const help = t === null ? undefined : INTO_INTEGER[t.category];
    if (help === undefined) return false;
    this.reportCategory(
      value,
      CATEGORY_NAME[t!.category],
      width < TYPE_WIDTH[target] ? BitFieldText.named(width) : target,
      help(
        width < TYPE_WIDTH[target]
          ? `((${target})value)[0, ${width}]`
          : `(${target})value`,
      ),
      declaredAt,
    );
    return true;
  }

  /**
   * E0945: Rule 10.3 -- a Boolean takes only a Boolean (ADR-024, #2372): no
   * integer, literal or not, no character, enum or float. Each arm of a
   * ternary lands on its own.
   */
  private checkBoolean(
    value: TExpression,
    declaredAt: ISourceSite | undefined,
  ): void {
    const ternary = IntegerConversionCheck.ternaryOf(value);
    if (ternary !== null) {
      this.checkBoolean(ternary.whenTrue, declaredAt);
      this.checkBoolean(ternary.whenFalse, declaredAt);
      return;
    }
    if (value.kind === "parenthesized") {
      this.checkBoolean(value.expression, declaredAt);
      return;
    }
    if (this.checkBooleanExtraction(value)) return;
    // An untyped value of integer literals alone (`1`, `-1`, `1 + 1`) is a
    // number, and so is a header's integer macro (`#define MODE 2`)
    const leaves = OperandTyper.valueLeafExpressions(value);
    const literal = leaves.every(
      (leaf) => IntegerConversionCheck.integerLiteralText(leaf) !== null,
    );
    const integerMacro =
      !literal &&
      leaves.every(
        (leaf) =>
          IntegerConversionCheck.integerLiteralText(leaf) !== null ||
          this.isIntegerMacro(leaf),
      );
    const from = IntegerConversionCheck.categorized(
      value,
      this.context,
    )?.category;
    const number = literal || integerMacro;
    if (from === "boolean" || (from === undefined && !number)) return;
    if (from === "none" && !number) return;
    let named = from === undefined ? "" : CATEGORY_NAME[from];
    if (from === undefined || from === "none") {
      named = literal ? "an integer literal" : "an integer macro";
    }
    this.reportCategory(
      value,
      named,
      "bool",
      "A number is not a bool (ADR-024); say what makes it true: value != 0",
      declaredAt,
    );
  }

  /**
   * E0869: a Boolean holds one bit, so an extraction is judged by the bits it
   * takes there as everywhere (ADR-072 rulings 17 and 18, #2484 review):
   * `f.Enable <- m[0, 3]` would keep 5 as true. True when reported.
   */
  private checkBooleanExtraction(value: TExpression): boolean {
    const t = OperandTyper.typeOf(value, this.context);
    if (t?.form.kind !== "bitRange") return false;
    const width = t.form.width;
    if (width === null || width <= 1) return false;
    this.found.push({
      code: "E0869",
      span: value.span,
      declaredAt: BindingSite.ofOperands([value], this.context),
      message: `Cannot assign ${BitFieldText.named(width, "extraction")} to bool (narrowing)`,
      helpText:
        "Extract one bit, [start, 1], or say what makes it true: value != 0",
    });
    return true;
  }

  /**
   * The value's type, unless it is a bit extraction: a subscript into a
   * scalar reinterprets bits and carries no category (ADR-024)
   */
  private static categorized(
    value: TExpression,
    context: IAnalysisContext,
  ): IOperandType | null {
    const t = OperandTyper.typeOf(value, context);
    return t === null || t.form.kind === "bitRange" ? null : t;
  }

  private reportCategory(
    value: TExpression,
    what: string,
    target: string,
    helpText: string,
    declaredAt: ISourceSite | undefined,
  ): void {
    this.found.push({
      code: "E0945",
      span: value.span,
      declaredAt: declaredAt ?? BindingSite.ofOperands([value], this.context),
      message: `Cannot assign ${what} value to ${target} (MISRA C:2012 Rule 10.3): '${value.written}'`,
      helpText,
    });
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
  /** A bare name the file's headers define as an integer macro */
  private isIntegerMacro(leaf: TExpression): boolean {
    if (leaf.kind !== "identifier") return false;
    const macro = this.context.program.headerMacro(
      this.context.sourceFile,
      leaf.name,
    );
    return macro?.kind === "integer" && macro.isBoolean !== true;
  }

  private static integerLiteralText(value: TExpression): string | null {
    const negated = value.kind === "unary" && value.operator === "-";
    const literal = negated ? value.operand : value;
    if (literal.kind !== "literal") return null;
    const text = negated ? `-${literal.text}` : literal.text;
    return INTEGER_LITERAL.test(text) ? text : null;
  }

  private checkFloating(target: string, value: TExpression): boolean {
    const floating = CompositeType.floatingOf(
      OperandTyper.valueLeaves(value, this.context),
    );
    if (floating === null) return false;
    this.found.push({
      code: "E0891",
      span: value.span,
      declaredAt: BindingSite.ofOperands([value], this.context),
      message: `Implicit conversion from floating ${floating} to integer ${target}`,
      helpText: `Write the conversion as a cast, which saturates: (${target})value (ADR-024)`,
    });
    return true;
  }

  private checkLiteral(
    target: string,
    text: string,
    at: TExpression,
    declaredAt: ISourceSite | undefined,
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
        helpText: "Widen the target type, or narrow the value.",
      });
    }
  }

  private checkConversion(
    target: string,
    source: TSource,
    at: TExpression,
    kind: "assign" | "cast",
    targetWidth: number = TYPE_WIDTH[target],
  ): void {
    const verb = kind === "cast" ? "cast" : "assign";
    const subject = kind === "cast" ? "expr" : "value";
    const into =
      targetWidth === TYPE_WIDTH[target]
        ? target
        : BitFieldText.named(targetWidth);

    if (source.width > targetWidth) {
      this.found.push({
        code: "E0869",
        span: at.span,
        declaredAt: BindingSite.ofOperands([at], this.context),
        message: `Cannot ${verb} ${source.name} to ${into} (narrowing)`,
        // An extraction already says which bits; it must take fewer of them
        helpText:
          source.signed === null
            ? `Extract no more bits than the target holds: [start, ${targetWidth}]`
            : `Use bit indexing to say which bits you mean: ${subject}[0, ${targetWidth}]`,
      });
      return;
    }
    if (
      source.signed !== null &&
      source.signed !== TypeCheckUtils.isSigned(target)
    ) {
      this.found.push({
        code: "E0869",
        span: at.span,
        declaredAt: BindingSite.ofOperands([at], this.context),
        message: `Cannot ${verb} ${source.name} to ${into} (sign change)`,
        // No wider than the source, or the extraction is out of bounds
        helpText: `Use bit indexing to reinterpret the bits explicitly: ${subject}[0, ${Math.min(source.width, targetWidth)}]`,
      });
    }
  }

  // --- What type a source is ------------------------------------------------

  /**
   * What a source converts from, or null when the rule does not judge it
   * (#1668, the design's §5 row):
   *
   * - a top-level ternary, which only a cast brings here: `check` takes
   *   each arm where it stands;
   * - a lone bit extraction, `large[0, 8]`: ADR-024's explicit reinterpret,
   *   the form this rule tells the author to use, judged by the bits it
   *   takes and never by sign;
   * - a bitmap field, by its own width, not its `u8`'s (ruling 17);
   * - a composite, `a + b`: its integer type, as the typer settled it -- the
   *   one rule 2.2 sizes its clamp helper by -- unless `composites` is false,
   *   as for a cast;
   * - anything else: the typer's type, a C or C++ integer included, at its
   *   width on this target; a suffixed literal is its suffix's type.
   */
  private conversionSource(
    expr: TExpression,
    composites: boolean,
  ): TSource | null {
    if (expr.kind === "ternary") return null;
    const t = OperandTyper.typeOf(expr, this.context);
    if (t === null) return null;
    if (t.form.kind === "composite") {
      return composites && t.bitWidth !== null && t.typeName !== null
        ? IntegerConversionCheck.named(t.typeName)
        : null;
    }
    if (t.form.kind === "bitRange") {
      const width = t.form.width;
      return width === null
        ? null
        : {
            width,
            signed: null,
            name: BitFieldText.named(width, "extraction"),
          };
    }
    return IntegerConversionCheck.integerSource(t);
  }

  private static named(typeName: string): TSource | null {
    if (!TypeCheckUtils.isInteger(typeName)) return null;
    return {
      width: TYPE_WIDTH[typeName],
      signed: TypeCheckUtils.isSigned(typeName),
      name: typeName,
    };
  }

  private static integerSource(t: IOperandType): TSource | null {
    if (t.dimensions.length > 0 || t.bitWidth === null) return null;
    if (t.category !== "signed" && t.category !== "unsigned") return null;
    const signed = t.category === "signed";
    const name = `${signed ? "i" : "u"}${t.bitWidth}`;
    if (TypeCheckUtils.isInteger(name))
      return { width: t.bitWidth, signed, name };
    return { width: t.bitWidth, signed, name: BitFieldText.named(t.bitWidth) };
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
