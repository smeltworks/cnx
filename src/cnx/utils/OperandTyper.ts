/**
 * #1668: the one operand typer.
 *
 * Pass 2.1 (the analyzers) and pass 2.2 (planning the C) each typed
 * operands with a chain walker of their own, so every expression shape had
 * to be taught twice, and the two already disagreed. This answers "what is
 * the value type of this operand" once, as a pure function of the node and
 * the typing context -- no field, no state, no registry. Each consuming rule
 * applies its own policy to the facts; none is decided here.
 *
 * Names bind through `IProgram.bindValue`, so a local, a parameter, a scope
 * member and a global are found the same way for typing and emission; a C
 * or C++ header's operand is typed by `ForeignTypeFacts` from its spelling
 * and the run's target.
 */
import ExpressionChildren from "./ExpressionChildren";
import Evaluated from "./Evaluated";
import ExpressionShape from "./ExpressionShape";
import ConstExprLowering from "./ConstExprLowering";
import ConstantEvaluator from "./ConstantEvaluator";
import BitmapFieldStep from "./BitmapFieldStep";
import ConstantFold from "./ConstantFold";
import TTypeUtils from "./TTypeUtils";
import StringUtils from "./StringUtils";
import HeaderPlace from "./HeaderPlace";
import HeaderReading from "./HeaderReading";
import type THeaderTypeReader from "../types/THeaderTypeReader";
import TypeCheckUtils from "./TypeCheckUtils";
import TYPE_WIDTH from "../types/TYPE_WIDTH";
import ForeignTypeFacts from "./ForeignTypeFacts";
import HoldingWidth from "./HoldingWidth";
import BareOperand from "./BareOperand";
import LiteralUtils from "./LiteralUtils";
import LengthProperty from "./LengthProperty";
import TypeHead from "./TypeHead";
import RegisterInstance from "./RegisterInstance";
import SafeDivisionName from "./SafeDivisionName";
import type IRegisterMemberSymbol from "../types/symbols/IRegisterMemberSymbol";
import type IHeaderPlace from "../types/IHeaderPlace";
import type IHeaderTypeReading from "../types/IHeaderTypeReading";
import ResolvedTarget from "./ResolvedTarget";
import PROPERTY_NAMES from "./constants/PROPERTY_NAMES";
import SubscriptClassifier from "./SubscriptClassifier";
import TypeResolver from "./TypeResolver";
import TypeNameLadder from "./TypeNameLadder";
import type THeaderMacro from "../types/THeaderMacro";
import type IChainStep from "../types/IChainStep";
import type IChainTyping from "../types/IChainTyping";
import type TPointerOrStruct from "../types/TPointerOrStruct";
import type IEnumFieldUse from "../types/IEnumFieldUse";
import type IOperandType from "../types/IOperandType";
import type INamedTypeResolution from "../types/INamedTypeResolution";
import type TOverflowBehavior from "../types/TOverflowBehavior";
import type IOverflowBoundsSyntax from "../types/syntax/IOverflowBoundsSyntax";
import type ITargetDescription from "../types/ITargetDescription";
import type ICharacterSpan from "../types/ICharacterSpan";
import type IOperationOverflow from "../types/IOperationOverflow";
import type ITypingContext from "../types/ITypingContext";
import type TEssentialCategory from "../types/TEssentialCategory";
import type TType from "../types/TType";
import type TValueBinding from "../types/TValueBinding";
import type TSubscriptKind from "../types/TSubscriptKind";
import type TSubscriptRejection from "../types/TSubscriptRejection";
import type IFieldBits from "../types/IFieldBits";
import type TExpression from "../types/syntax/TExpression";
import SubscriptWidth from "./SubscriptWidth";
import type TExpressionOf from "../types/syntax/TExpressionOf";
import type TPostfixOpSyntax from "../types/syntax/TPostfixOpSyntax";
import type TTypeSyntax from "../types/syntax/TTypeSyntax";
import type IVariableDeclarationSyntax from "../types/syntax/IVariableDeclarationSyntax";
import DeclaredTypeFacts from "./DeclaredTypeFacts";
import type IOverflowBounds from "../types/IOverflowBounds";
import ISR_TYPE_NAME from "./constants/ISR_TYPE_NAME";

/** Where a chain walk stands between operations */
type TChainValue =
  | {
      readonly k: "value";
      readonly t: IOperandType;
      /**
       * A register member (ADR-004), by its C name and its register's: its
       * subscripts are bits, and a field of it is written per the member's
       * access. Null for any other value.
       */
      readonly registerMember: {
        readonly register: string;
        readonly cName: string;
      } | null;
    }
  | { readonly k: "scope"; readonly scopePath: string }
  /**
   * A type named where a value would be, `u32` or `Point.y` (#1975): no
   * value, but the shape ADR-058's length properties measure
   */
  | { readonly k: "type"; readonly t: IOperandType }
  | { readonly k: "enumType"; readonly name: string }
  | { readonly k: "register"; readonly name: string }
  | {
      readonly k: "function";
      readonly cName: string;
      readonly returnType: TType;
      readonly returnOverflow: TOverflowBehavior;
      readonly returnOverflowBounds: IOverflowBounds | null;
    }
  /**
   * An unresolved name path: a C/C++ namespace, class or function. `owner` is
   * the stored name of the C++ class the path starts in (`dev.read` starts
   * in `Dev`), undefined for a path written from file scope (#2116)
   */
  | {
      readonly k: "foreignPath";
      readonly owner: string | undefined;
      readonly path: readonly string[];
    }
  /**
   * A header's function pointer, a variable or a struct's field, not yet
   * called: its declared C type, and its call's result
   */
  | {
      readonly k: "foreignFunction";
      readonly cType: string;
      readonly result: IOperandType | null;
    }
  | { readonly k: "unknown" };

const UNKNOWN: TChainValue = { k: "unknown" };

/** The operations a chain applies after its head */
type TChainOps = readonly TPostfixOpSyntax[];

/**
 * A parenthesized postfix prefix, typed once with the facts its outer chain
 * cannot see: its final step, and whether it ends on a bit-field.
 */
interface IChainPrefix {
  readonly lastStep: IChainStep | undefined;
  readonly bitFieldKind: TBitFieldKind;
}

/** A chain's head, typed, and the operations left to apply to it */
interface IChainStart {
  binding: TValueBinding | null;
  value: TChainValue;
  ops: TChainOps;
  /** Present when the head is a parenthesized postfix chain */
  readonly prefix?: IChainPrefix;
}

/** How an operand came to have its type */
type TOperandForm = IOperandType["form"];

/** Whether a member step ends on a bitmap field or a C header bit-field */
type TBitFieldKind = "bitmap" | "header" | null;

const DECLARED: TOperandForm = { kind: "declared" };

/** A name that may be a macro cnx could not read (#1688, ADR-024) */
const UNREAD_MACRO: THeaderMacro = { kind: "unreadable" };

class OperandTyper {
  /**
   * Whether evaluating an expression has a side effect: it calls a function,
   * whether or not the typer can type the call, or reads a volatile or
   * atomic declaration, anywhere a child of it is evaluated -- a cast's
   * operand, a comparison's operands, a ternary's condition and a shift's
   * count included (#2724, #2727). 2.1 stores this answer on every
   * operation's type, and it is the one test for an element read's own side
   * effect, for a read-modify-write target that would evaluate the
   * expression twice (E0890), and for a saturating cast's operand (ADR-024).
   */
  static hasSideEffect(expr: TExpression, ctx: ITypingContext): boolean {
    return (
      OperandTyper.ownSideEffect(expr, ctx) ||
      ExpressionChildren.of(expr).some((child) =>
        OperandTyper.hasSideEffect(child, ctx),
      )
    );
  }

  /**
   * A side effect an expression has of its own, not through a child: a call,
   * typed or not, or a read the typer marks volatile or atomic, a name's or a
   * chain's. An operation has none of its own.
   */
  private static ownSideEffect(
    expr: TExpression,
    ctx: ITypingContext,
  ): boolean {
    switch (expr.kind) {
      case "postfix":
        return (
          expr.ops.some((op) => op.kind === "call") ||
          OperandTyper.typeOf(expr, ctx)?.hasSideEffect === true
        );
      case "identifier":
        return OperandTyper.typeOf(expr, ctx)?.hasSideEffect === true;
      default:
        return false;
    }
  }

  /**
   * Whether a bit or bit-range subscript writes the value's bits (ADR-007):
   * an integer's, of any width, or a float's, through a union. The classifier
   * and the member-chain writer ask this one question (#1760 review), which
   * each had answered for integers alone, so a float element or field bit
   * write fell through to a plain subscript store that C rejects.
   */
  static hasWritableBits(t: IOperandType | null): boolean {
    return (
      t?.category === "signed" ||
      t?.category === "unsigned" ||
      t?.category === "floating"
    );
  }

  /**
   * A C string, an opaque handle or a struct, whole; null for any other
   * value, an array of them included. The one answer the operator rule and
   * the subscript classifier read (#1609): no arithmetic, bitwise or shift
   * operator takes one, and no subscript does (ADR-046, ADR-030, ADR-007).
   */
  static pointerOrStruct(t: IOperandType | null): TPointerOrStruct | null {
    if (t === null || t.dimensions.length > 0) return null;
    if (t.typeName === "cstring") return "cstring";
    if (t.handleTypeName !== null) return "handle";
    return t.structTypeName === null ? null : "struct";
  }

  /**
   * The type 2.2 reads an expression AS, for the sites that take one type for
   * the whole of it: the MISRA 10.3 cast on an initializer, a simple
   * assignment, a slice source, a call argument, `~`'s width. A composite or a
   * ternary has no one type there -- its operands are typed one by one, by
   * CompositeType -- so it is null, as it always was; anything else is the
   * typer's type: `int` for an unsuffixed literal, the suffix's for a
   * suffixed one, `bool` for a Boolean.
   */
  static directTypeName(t: IOperandType | null): string | null {
    if (t === null) return null;
    if (t.form.kind === "composite" || t.form.kind === "ternary") return null;
    return t.typeName;
  }

  /**
   * The value type of any expression-level node: it descends through
   * single-child levels, parentheses, unary operators, ternaries and
   * composites. Null when the operand has no type this can settle.
   */
  static typeOf(expr: TExpression, ctx: ITypingContext): IOperandType | null {
    switch (expr.kind) {
      case "postfix":
        return OperandTyper.walkChain(expr, ctx).last;
      case "identifier":
        return OperandTyper.identifierType(expr, ctx);
      case "parenthesized":
        return OperandTyper.typeOf(expr.expression, ctx);
      case "literal":
        return OperandTyper.literalType(expr);
      case "cast":
        return OperandTyper.castType(expr, ctx);
      // #1754: an operation's type is 2.1's evaluation of it
      case "unary":
      case "ternary":
      case "binary":
        return Evaluated.operation(expr, ctx).type;
      default:
        return null;
    }
  }

  /**
   * The value leaves of one arithmetic or bitwise level (#1668, §3.6), by the
   * one collection rule every consumer shares. It descends through arithmetic
   * and bitwise levels, parentheses, a ternary's VALUE arms (never its
   * condition), and unary `-` and `~`; it stops at a postfix chain, a cast, a
   * Boolean-valued level or `!` (one Boolean leaf) and `sizeof`; it excludes
   * a shift count.
   */
  static valueLeaves(
    expr: TExpression,
    ctx: ITypingContext,
  ): Array<IOperandType | null> {
    return OperandTyper.valueLeafExpressions(expr).map((leaf) =>
      OperandTyper.typeOf(leaf, ctx),
    );
  }

  /**
   * The expressions `valueLeaves` types, by the same collection rule. An
   * expression `isLeaf` accepts is one leaf, however it is built.
   */
  static valueLeafExpressions(
    expr: TExpression,
    isLeaf: (expr: TExpression) => boolean = () => false,
  ): TExpression[] {
    if (isLeaf(expr)) return [expr];
    const children = OperandTyper.valueChildren(expr);
    return children === null
      ? [expr]
      : children.flatMap((child) =>
          OperandTyper.valueLeafExpressions(child, isLeaf),
        );
  }

  /**
   * Every node of `expr`'s value, by the descent its value leaves are found
   * with: `expr`, each level and wrapper inside it, and each leaf. A cast, a
   * call and a subscript are leaves, so what lands in them is not here.
   */
  static valueNodes(expr: TExpression): TExpression[] {
    const children = OperandTyper.valueChildren(expr);
    return children === null
      ? [expr]
      : [expr, ...children.flatMap(OperandTyper.valueNodes)];
  }

  /**
   * The expressions a value is made of, one level down: a composite level's
   * operands, a ternary's arms -- its condition is not its value -- or the one
   * a wrapper is. Null for a leaf.
   */
  private static valueChildren(
    expr: TExpression,
  ): readonly TExpression[] | null {
    if (OperandTyper.isCompositeLevel(expr)) return expr.operands;
    if (expr.kind === "ternary") return [expr.whenTrue, expr.whenFalse];
    const operand = OperandTyper.wrappedOperand(expr);
    return operand === null ? null : [operand];
  }

  /**
   * The one expression a wrapper's value is: a parenthesized expression, a
   * shift's left operand (its count is not a value leaf), or the operand of
   * a unary `-` or `~` -- except a negated literal, `-5`, which is one leaf.
   * Null for anything else.
   *
   * The one descent `valueLeaves` and `compositeLevelOf` share (#1760 second
   * review): the second stopped at a unary or a shift, so the category of
   * `-(a + 'A')` was scanned from leaves that disagree, where `(a + 'A')`
   * had its level's.
   */
  private static wrappedOperand(expr: TExpression): TExpression | null {
    if (expr.kind === "parenthesized") return expr.expression;
    if (expr.kind === "binary" && expr.level === "shift") {
      return expr.operands[0];
    }
    if (expr.kind !== "unary") return null;
    if (expr.operator !== "-" && expr.operator !== "~") return null;
    const negatedLiteral =
      expr.operator === "-" && expr.operand.kind === "literal";
    return negatedLiteral ? null : expr.operand;
  }

  /**
   * A postfix chain or assignment target, typed one operation at a time. A
   * `this.` or `global.` root has consumed its first `.name`.
   */
  static chainOf(chain: TExpression, ctx: ITypingContext): IChainTyping {
    return OperandTyper.walkChain(chain, ctx).typing;
  }

  /**
   * An operand's compile-time integer value, by the one evaluator (#1175):
   * literals, names that bind here to a const (through the one binder, so a
   * const local shadows as it does everywhere else), and the arithmetic over
   * them that C computes exactly. Anything else -- a call, an element, a
   * variable, arithmetic ADR-044 would clamp or wrap -- is a runtime value:
   * null. So is a comparison, which is a bool, not an integer.
   *
   * This used to read only a literal under leading minus signs or a bare
   * name, and called arithmetic a runtime value, because folding it exactly
   * disagreed with ADR-044's saturating C. The evaluator folds at the
   * operands' width and declines where C would clamp, so that reason is gone,
   * and a fifth rule for a constant's value with it.
   */
  /**
   * The evaluator's whole answer for `expr`, folded in `context` (a type
   * name) when given: an `overflow` is a known value that does not fit (#1618).
   * An integer header macro cnx can read is known, as the unsuffixed literal
   * its handling is (ADR-024, #2424): `i8 n <- BIG` with `#define BIG 300`
   * is E0868, as `i8 n <- 300` is.
   */
  static constantResultOf(
    expr: TExpression,
    ctx: ITypingContext,
    context: string | null = null,
  ): ReturnType<typeof ConstantEvaluator.evaluate> {
    return ConstantEvaluator.evaluate(
      ConstExprLowering.lower(expr),
      ConstantFold.readingHeaderMacros(ctx.program, ctx.sourceFile),
      context,
    );
  }

  static constantOf(expr: TExpression, ctx: ITypingContext): number | null {
    const result = ConstantEvaluator.evaluate(
      ConstExprLowering.lower(expr),
      ConstantFold.environment(ctx.program, ctx.sourceFile),
    );
    return result.kind === "value" && result.typeName !== "bool"
      ? (ConstantEvaluator.toNumber(result.value) ?? null)
      : null;
  }

  /**
   * A bare name's value type as it binds at `at`: a local, a member, a
   * global or a header's variable, through Program's one binder. For a rule
   * that holds a name rather than an expression node.
   */
  static typeOfName(
    name: string,
    at: { line: number; column: number },
    ctx: ITypingContext,
  ): IOperandType | null {
    const binding = ctx.program.bindValue(ctx.sourceFile, null, name, at);
    return binding && binding.kind !== "scope"
      ? OperandTyper.boundValue(binding, ctx)
      : null;
  }

  /** The value type an assignment target writes */
  static typeOfTarget(
    target: TExpression,
    ctx: ITypingContext,
  ): IOperandType | null {
    return OperandTyper.walkChain(target, ctx).last;
  }

  /**
   * The enum or the scope a chain names where a member of it would be:
   * `Color`, `Panel.Mode`, `Motor[0]`; null for any other chain. Its C name,
   * and how many of the chain's operations follow the name.
   */
  static enumOrScopeNamed(
    chain: TExpression,
    ctx: ITypingContext,
  ): { kind: "enum" | "scope"; cName: string; opsAfter: number } | null {
    const { value, ops } = OperandTyper.chainStart(chain, ctx);
    let current = value;
    let bitField: TBitFieldKind = null;
    let at = 0;
    while (ops[at]?.kind === "member") {
      const applied = OperandTyper.applyOp(current, ops[at], ctx, bitField);
      bitField = applied.bitField;
      current = applied.next;
      at++;
    }
    const opsAfter = ops.length - at;
    switch (current.k) {
      case "enumType":
        return { kind: "enum", cName: current.name, opsAfter };
      case "scope":
        return { kind: "scope", cName: current.scopePath, opsAfter };
      default:
        return null;
    }
  }

  /**
   * ADR-072: the register instance an expression names as a whole --
   * `GPIO1`, `this.PORT`, `Board.PORT` -- by its C name; null for anything
   * else, a member of one included
   */
  static registerInstanceOf(
    expr: TExpression,
    ctx: ITypingContext,
  ): string | null {
    const start = OperandTyper.chainStart(
      ExpressionShape.unparenthesized(expr),
      ctx,
    );
    let current = start.value;
    let bitField: TBitFieldKind = OperandTyper.startBitField(start);
    for (const op of start.ops) {
      const applied = OperandTyper.applyOp(current, op, ctx, bitField);
      bitField = applied.bitField;
      current = applied.next;
    }
    return current.k === "register" ? current.name : null;
  }

  /**
   * ADR-072: the register type an expression names whole -- an instance's,
   * or a register parameter's -- by its C name; null for anything else, a
   * member of one included
   */
  static wholeRegisterTypeOf(
    expr: TExpression,
    ctx: ITypingContext,
  ): string | null {
    expr = ExpressionShape.unparenthesized(expr);
    const instance = OperandTyper.registerInstanceOf(expr, ctx);
    if (instance !== null) {
      const symbol = ctx.program.symbolByCName(instance);
      return RegisterInstance.isInstance(symbol) ? symbol.registerType : null;
    }
    if (expr.kind === "postfix" && expr.ops.length > 0) return null;
    const root = OperandTyper.rootOfTarget(expr, ctx);
    if (root?.kind !== "local" || root.declaration.kind !== "parameter") {
      return null;
    }
    return (
      RegisterInstance.typeNamedBy(ctx.program, root.declaration.type)
        ?.fullyQualifiedCName ?? null
    );
  }

  /** What a target's chain is rooted in: the declaration it writes into */
  static rootOfTarget(
    target: TExpression,
    ctx: ITypingContext,
  ): TValueBinding | null {
    return OperandTyper.walkChain(target, ctx).typing.root;
  }

  /**
   * ADR-014: the arrays a value passes by reference -- itself, or each value
   * arm of a ternary, through parentheses. Null when one is not an array: a
   * list, a string literal or a scalar is not passed as it stands, and nor is
   * a value the typer cannot type (a C macro such as `#define LIMIT 5`), which
   * is asked for a list as a scalar is.
   */
  static arrayArms(
    expr: TExpression,
    ctx: ITypingContext,
  ): TExpression[] | null {
    const inner = ExpressionShape.unparenthesized(expr);
    if (inner.kind === "ternary") {
      const whenTrue = OperandTyper.arrayArms(inner.whenTrue, ctx);
      const whenFalse = OperandTyper.arrayArms(inner.whenFalse, ctx);
      return whenTrue === null || whenFalse === null
        ? null
        : [...whenTrue, ...whenFalse];
    }
    if (
      inner.kind === "arrayInitializer" ||
      inner.kind === "structInitializer" ||
      ExpressionShape.isStringLiteral(inner)
    ) {
      return null;
    }
    const typed = OperandTyper.typeOf(inner, ctx);
    return typed !== null && typed.dimensions.length > 0 ? [inner] : null;
  }

  /**
   * The dimensions an assignment target takes a whole array of (#1782):
   * none for a scalar, an element, or an ADR-007 slice, which writes a
   * value's bytes rather than an array.
   */
  static wholeArrayDimensions(
    target: TExpression,
    ctx: ITypingContext,
  ): ReadonlyArray<number | string> {
    const { typing, last } = OperandTyper.walkChain(target, ctx);
    if (last === null || typing.steps.at(-1)?.subscript === "array_slice") {
      return [];
    }
    return last.dimensions;
  }

  /** The chain typed, and the value it ends on */
  private static walkChain(
    chain: TExpression,
    ctx: ITypingContext,
  ): { typing: IChainTyping; last: IOperandType | null } {
    const start = OperandTyper.chainStart(chain, ctx);
    const steps: Array<Omit<IChainStep, "enumField" | "beforeEnumField">> = [];
    let current = start.value;
    // Grouping leaves the prefix's terminal bit-field status on the first outer
    // step, so subscript depth still measures the field it stood on.
    let bitField: TBitFieldKind = OperandTyper.startBitField(start);
    let place =
      start.binding?.kind === "foreign"
        ? HeaderPlace.ofVariable(start.binding.name, ctx.symbolTable)
        : null;
    for (const op of start.ops) {
      place = OperandTyper.headerPlaceOf(current, ctx) ?? place;
      const before = OperandTyper.measuredBy(current, op, ctx);
      const applied = OperandTyper.applyOp(current, op, ctx, bitField);
      const { next, subscript, subscriptRejection } = applied;
      const fieldStep = bitField !== null ? steps.at(-1) : undefined;
      const fieldBits = OperandTyper.fieldBitsOf(fieldStep, subscript, ctx);
      const callee =
        op.kind === "call" ? OperandTyper.calleeOf(current, ctx) : null;
      steps.push({
        before,
        ...OperandTyper.memberFacts(before, op, place, ctx),
        beforeNamesType: current.k === "type" || current.k === "enumType",
        beforeIsBitField: bitField !== null,
        fieldBits,
        ...OperandTyper.registerFacts(
          current,
          next,
          fieldBits === null ? undefined : fieldStep,
        ),
        subscript,
        subscriptRejection,
        after: next.k === "value" ? next.t : null,
        callee,
      });
      bitField = applied.bitField;
      current = next;
      place = OperandTyper.headerPlaceAfter(place, op, callee, ctx);
    }
    // A field typed by an enum is judged by the steps after it (#2583)
    const grouped = OperandTyper.groupedEnumField(start.prefix, steps, ctx);
    const typed = steps.map(
      (step, index): IChainStep => ({
        ...step,
        enumField: BitmapFieldStep.enumFieldUse(
          steps,
          index,
          ctx.symbols.bitmapFields,
        ),
        beforeEnumField: index === 0 ? grouped : null,
      }),
    );
    return {
      // `steps[i]` is the step `ops[i]` resolved, in `start.ops`' order (#2079
      // review: a rule naming the op a chain passes a property through reads
      // it at the step's index; `start.ops`, not the chain's, is what the walk
      // consumed -- a `this.` root has its first `.name` already)
      typing: {
        root: start.binding,
        steps: typed,
        ops: start.ops,
        endsOnBitField: bitField,
      },
      last: OperandTyper.chainValue(current, ctx),
    };
  }

  /**
   * ADR-034 (#2583): the enum-typed bitmap field a parenthesized chain ends
   * on, used as the rest of this chain uses it. Parentheses hide that
   * field's `.field` step from this chain's steps; the prefix's final step is
   * the one its initial walk already typed, so grouping leaves bit reads and
   * subscript rejection unchanged without typing the prefix again.
   */
  private static groupedEnumField(
    prefix: IChainPrefix | undefined,
    following: ReadonlyArray<Omit<IChainStep, "enumField" | "beforeEnumField">>,
    ctx: ITypingContext,
  ): IEnumFieldUse | null {
    if (following.length === 0) return null;
    const fieldStep = prefix?.lastStep;
    if (fieldStep?.enumField == null) return null;
    return BitmapFieldStep.enumFieldUse(
      [fieldStep, ...following],
      0,
      ctx.symbols.bitmapFields,
    );
  }

  /**
   * The member a step names, whether it is a property of the value it follows
   * (ADR-058), and whether C reaches it through a header's pointer
   */
  private static memberFacts(
    before: IOperandType | null,
    op: TPostfixOpSyntax,
    place: IHeaderPlace | null,
    ctx: ITypingContext,
  ): Pick<IChainStep, "member" | "property" | "throughHeaderPointer"> {
    if (op.kind !== "member") return { member: null, property: null };
    const isProperty =
      before !== null && OperandTyper.readsProperty(before, op.name, ctx);
    const isThroughPointer =
      place !== null && HeaderPlace.isPointer(place, ctx.symbolTable);
    return {
      member: op.name,
      property: isProperty ? op.name : null,
      ...(isThroughPointer && { throughHeaderPointer: true }),
    };
  }

  /**
   * The register member (ADR-004) a step starts from and the one it gives, by
   * its C name and its register's. The bits of a bitmap field start where
   * `fieldStep`, the step that named the field, did.
   */
  private static registerFacts(
    current: TChainValue,
    next: TChainValue,
    fieldStep: Omit<IChainStep, "enumField" | "beforeEnumField"> | undefined,
  ): Pick<
    IChainStep,
    "beforeRegisterMember" | "beforeRegister" | "registerMember" | "register"
  > {
    const from = current.k === "value" ? current.registerMember : null;
    const to = next.k === "value" ? next.registerMember : null;
    const before = fieldStep ?? {
      beforeRegisterMember: from?.cName ?? null,
      beforeRegister: from?.register ?? null,
    };
    return {
      beforeRegisterMember: before.beforeRegisterMember,
      beforeRegister: before.beforeRegister,
      registerMember: to?.cName ?? null,
      register: to?.register ?? null,
    };
  }

  /**
   * Where a value the typer names stands in a header's object: a header's
   * struct, wherever it is held, or a variable of a C++ namespace. Null for
   * any other value, which stands where the steps before it lead.
   */
  private static headerPlaceOf(
    current: TChainValue,
    ctx: ITypingContext,
  ): IHeaderPlace | null {
    if (current.k === "foreignPath") {
      const name = OperandTyper.foreignPathName(current, ctx);
      return name === null
        ? null
        : HeaderPlace.ofVariable(name, ctx.symbolTable);
    }
    if (current.k !== "value") return null;
    const t = current.t;
    const type = t.cppClass === true ? (t.typeName ?? null) : t.structTypeName;
    return type === null ? null : { type, dimensions: t.dimensions.length };
  }

  /** Where a step leads from `place`: a call, to what the header's function gives */
  private static headerPlaceAfter(
    place: IHeaderPlace | null,
    op: TPostfixOpSyntax,
    callee: string | null,
    ctx: ITypingContext,
  ): IHeaderPlace | null {
    if (callee !== null) return HeaderPlace.ofResult(callee, ctx.symbolTable);
    return place === null
      ? null
      : HeaderPlace.after(place, op, ctx.symbolTable);
  }

  /**
   * The value a chain ends on: a value's type, or a function's (#1498) when
   * the chain names one with no call after it -- `global.f`, `Scope.f`, or a
   * C or C++ header's function
   */
  private static chainValue(
    current: TChainValue,
    ctx: ITypingContext,
  ): IOperandType | null {
    if (current.k === "value") return current.t;
    if (current.k === "function") {
      return OperandTyper.callbackValueOf(current.cName, ctx);
    }
    if (current.k === "foreignPath") {
      const name = OperandTyper.foreignPathName(current, ctx);
      return name === null ? null : OperandTyper.headerFunctionValue(name, ctx);
    }
    if (current.k === "foreignFunction") {
      return ForeignTypeFacts.cFunctionPointerValue(current.cType);
    }
    if (current.k === "register") {
      return OperandTyper.registerValue(current.name, ctx);
    }
    return null;
  }

  /**
   * The register a bare name names at `scopePath`, by its C name: a scope's
   * own, else the file's; null where it names none
   */
  private static registerNamed(
    name: string,
    scopePath: string,
    ctx: ITypingContext,
  ): string | null {
    const registers = ctx.symbols.knownRegisters;
    const scoped =
      scopePath === ""
        ? undefined
        : ctx.program.memberOf(ctx.sourceFile, scopePath, name);
    if (scoped !== undefined && registers.has(scoped.fullyQualifiedCName)) {
      return scoped.fullyQualifiedCName;
    }
    return registers.has(name) ? name : null;
  }

  /**
   * #1498: a whole register instance, `UART0`, is a value of its register
   * type, the type a register parameter it is passed to declares (ADR-072)
   */
  private static registerValue(
    instance: string,
    ctx: ITypingContext,
  ): IOperandType | null {
    const symbol = ctx.program.symbolByCName(instance);
    return RegisterInstance.isInstance(symbol)
      ? OperandTyper.plain(symbol.registerType)
      : null;
  }

  /**
   * What an op applies to: a value's type, or a named type's shape -- which
   * only a length property reads (#1975: `u32.type_byte_length`, `Mode.type_byte_length`)
   */
  private static measuredBy(
    current: TChainValue,
    op: TPostfixOpSyntax,
    ctx: ITypingContext,
  ): IOperandType | null {
    if (current.k === "value" || current.k === "type") return current.t;
    // #2065: a function, a cnx one or a header's field, subscripted or
    // measured, is the function value it is: it has no bits, and no length
    // but its storage's. A call applies to the function's signature, which
    // the call's own step reads
    if (
      (current.k === "function" || current.k === "foreignFunction") &&
      op.kind !== "call"
    ) {
      return OperandTyper.chainValue(current, ctx);
    }
    if (
      current.k === "enumType" &&
      op.kind === "member" &&
      OperandTyper.enumReadsProperty(current.name, op.name, ctx)
    ) {
      return OperandTyper.enumShape(current.name, ctx);
    }
    return null;
  }

  /** A cnx enum named as a type, as its length properties measure it */
  private static enumShape(cName: string, ctx: ITypingContext): IOperandType {
    return {
      ...OperandTyper.plain(cName),
      ...OperandTyper.namedFacts(cName, ctx),
    };
  }

  /** `Mode.type_byte_length`: a property name the enum declares no member of */
  private static enumReadsProperty(
    cName: string,
    member: string,
    ctx: ITypingContext,
  ): boolean {
    const symbol = ctx.program.symbolByCName(cName);
    return (
      PROPERTY_NAMES.has(member) &&
      !(symbol?.kind === "enum" && symbol.members.has(member))
    );
  }

  /**
   * #1975: a type named at the head of a chain -- a primitive, a cnx
   * struct or bitmap (ADR-057's qualification, as every type position), or a
   * header's struct. Null for a name that is no such type.
   */
  private static typeHead(
    name: string,
    scopePath: string,
    ctx: ITypingContext,
  ): IOperandType | null {
    const primitive = TypeHead.primitive(name);
    if (primitive !== null) return OperandTyper.fromType(primitive, [], ctx);
    const cName = OperandTyper.scopeTypeCName(name, scopePath, ctx);
    const named = OperandTyper.namedTypeOf(cName, ctx);
    if (named !== null) return named;
    return TypeHead.header(name, ctx.symbolTable, OperandTyper.target(ctx)) ===
      null
      ? null
      : OperandTyper.headerTypeNamed(name, ctx);
  }

  /** A member of the enum the name names */
  private static enumMember(enumName: string): TChainValue {
    return {
      k: "value",
      registerMember: null,
      t: {
        ...OperandTyper.plain(enumName),
        category: "enum",
        enumTypeName: enumName,
        form: { kind: "enumMember" },
      },
    };
  }

  /** A cnx struct or bitmap the C name names; null for any other symbol */
  private static namedTypeOf(
    cName: string,
    ctx: ITypingContext,
  ): IOperandType | null {
    const symbol = ctx.program.symbolByCName(cName);
    // ADR-072: a register type is named, not read, as a struct type is
    if (RegisterInstance.isType(symbol)) {
      return OperandTyper.fromType({ kind: "register", name: cName }, [], ctx);
    }
    // An enum names its members first (`EMode.RUN`): `enumType` types it
    const type = TypeHead.ofSymbol(symbol, cName);
    return type === null || type.kind === "enum"
      ? null
      : OperandTyper.fromType(type, [], ctx);
  }

  /**
   * #1975 review, #2078: the op at which a chain that names a type stops
   * naming one it may. A type answers ADR-058's length properties, its own
   * and its fields' types' (`Point.y.type_byte_length`), and names no value. The
   * op that leaves that shape -- a missing field, `u32.foo`, a subscript --
   * or `at: null` for a chain that ends on the type (`Point.x`). Null for a
   * chain whose head is no type, or one that ends reading a length of one.
   */
  static typeNamedAsValue(
    chain: TExpression,
    ctx: ITypingContext,
  ): { at: TPostfixOpSyntax | null; type: IOperandType } | null {
    const start = OperandTyper.chainStart(chain, ctx);
    let current = start.value;
    let bitField: TBitFieldKind = OperandTyper.startBitField(start);
    for (const [i, op] of start.ops.entries()) {
      const applied = OperandTyper.applyOp(current, op, ctx, bitField);
      const next = applied.next;
      bitField = applied.bitField;
      if (current.k !== "type") {
        current = next;
        continue;
      }
      if (
        next.k === "type" ||
        (next.k === "value" && next.t.form.kind === "enumMember")
      ) {
        current = next;
        continue;
      }
      // A field of the name typed above; a length property ends the chain,
      // and LengthPropertyAnalyzer holds it to the type it is asked of
      if (op.kind === "member" && LengthProperty.isLength(op.name)) {
        const after = start.ops[i + 1];
        return after === undefined ? null : { at: after, type: current.t };
      }
      return { at: op, type: current.t };
    }
    return current.k === "type" ? { at: null, type: current.t } : null;
  }

  /**
   * Whether an operand's type is a string (ADR-045), an array of them
   * included: a `string<N>`, or the bare `string` keyword, whose capacity is
   * not known here -- main's `string args[]` (ADR-030) and an unsized
   * `const string`. #1668 (C12): three rules stood where this one does, and
   * only this one's callers ask it; the subscript shape knew only a capacity,
   * so the element of `args[0]` was read as a bit rather than a character.
   */
  /** A bounded string value -- not an array of them, nor an element of one, which is a char */
  static isScalarString(t: IOperandType | null): boolean {
    return t !== null && t.dimensions.length === 0 && OperandTyper.isString(t);
  }

  /**
   * A bounded `string<N>` value's capacity `N` -- not an array of them, which
   * an element of one is; null for anything else (#1737). What a copy into
   * the value is bounded by.
   */
  static scalarStringCapacity(
    t: IOperandType | null | undefined,
  ): number | null {
    if (t === null || t === undefined || t.dimensions.length > 0) return null;
    return t.stringCapacity;
  }

  /**
   * The capacity of the one `string<N>` a write stores whole -- through a
   * name or an element, never a slice or a bit of what it selects -- or null (#1731
   * review). 2.1's E0715 and 2.2's bounded copy both read it, so a `for`
   * header is never handed a copy 2.1 let through.
   */
  static wholeStringCapacity(
    written: IOperandType | null,
    subscript: TSubscriptKind | null,
  ): number | null {
    const writesWhole = subscript === null || subscript === "array_element";
    return writesWhole ? OperandTyper.scalarStringCapacity(written) : null;
  }

  /**
   * #1634: whether a value is a string, as the `string<N>` it lands in reads
   * it (ADR-045): a string literal; a `string<N>` or unsized `string` -- an
   * element or a field of one included; a concatenation of strings, or a
   * ternary between two; a C `char` array; or a substring of a string, its
   * `s[0]` among them. False for
   * every other value the typer types, so a category added later is no string
   * until this says so. Null for a value the typer leaves untyped, a header's
   * pointer among them (ForeignTypeFacts.operandType), which C judges.
   */
  static isStringValue(
    value: TExpression,
    ctx: ITypingContext,
  ): boolean | null {
    if (value.kind === "parenthesized") {
      return OperandTyper.isStringValue(value.expression, ctx);
    }
    const parts = OperandTyper.stringParts(value);
    if (parts !== null) {
      const each = parts.map((part) => OperandTyper.isStringValue(part, ctx));
      if (each.includes(false)) return false;
      return each.includes(null) ? null : true;
    }
    if (ExpressionShape.isStringLiteral(value)) return true;
    const t = OperandTyper.typeOf(value, ctx);
    if (t === null) return null;
    return (
      OperandTyper.isScalarString(t) ||
      (t.typeName === "char" && t.dimensions.length === 1) ||
      OperandTyper.isSubstring(value, ctx)
    );
  }

  /**
   * The values a ternary or a `+` chain is a string of, when each is: its two
   * arms, or its operands -- three or more among them, which #1954 tracks
   */
  private static stringParts(
    value: TExpression,
  ): readonly TExpression[] | null {
    if (value.kind === "ternary") return [value.whenTrue, value.whenFalse];
    return ExpressionShape.concatenationOperands(value);
  }

  /**
   * A subscript of one string, which ADR-045 reads as its substring:
   * `s[0, 2]`, or `s[0]`, its first character
   */
  static isSubstring(value: TExpression, ctx: ITypingContext): boolean {
    if (value.kind !== "postfix") return false;
    const step = OperandTyper.walkChain(value, ctx).typing.steps.at(-1);
    return (
      step !== undefined &&
      step.subscript !== null &&
      OperandTyper.isScalarString(step.before)
    );
  }

  /** `wholeStringCapacity` of what an assignment target writes */
  static stringCopyCapacity(
    target: TExpression,
    ctx: ITypingContext,
  ): number | null {
    const { written, subscript } = OperandTyper.writtenBy(target, ctx);
    return OperandTyper.wholeStringCapacity(written, subscript);
  }

  /**
   * #1748, #2373, #2385: the characters an assignment target writes in a
   * scalar `string<N>`, or null when it writes none. `s[i]` is `s[i, 1]`
   * (owner ruling, 2026-11-05), so both are one span: where it starts, how
   * many characters it holds (a range's length must fold), and the capacity
   * of the string it is in. Every later decision reads the span, never the
   * subscript's spelling.
   */
  static characterSpan(
    target: TExpression,
    ctx: ITypingContext,
  ): ICharacterSpan | null {
    const step = OperandTyper.walkChain(target, ctx).typing.steps.at(-1);
    const capacity =
      step === undefined
        ? null
        : OperandTyper.scalarStringCapacity(step.before);
    if (capacity === null || target.kind !== "postfix") return null;
    const last = target.ops.at(-1);
    if (last?.kind !== "subscript") return null;
    const start = last.start;
    if (step?.subscript === "array_element") {
      return { start, count: 1, capacity };
    }
    if (step?.subscript !== "array_slice") return null;
    const count = SubscriptWidth.of(last.length, ctx);
    return count === null ? null : { start, count, capacity };
  }

  /**
   * What a target writes and through which subscript: its last step's, or with
   * no step the root itself -- `x`, `this.x` or `global.x`
   */
  private static writtenBy(
    target: TExpression,
    ctx: ITypingContext,
  ): { written: IOperandType | null; subscript: TSubscriptKind | null } {
    const walked = OperandTyper.walkChain(target, ctx);
    const step = walked.typing.steps.at(-1);
    return step === undefined
      ? { written: walked.last, subscript: null }
      : { written: step.after, subscript: step.subscript };
  }

  static isString(t: IOperandType | null): boolean {
    if (t === null) return false;
    const name = t.typeName ?? "";
    return (
      t.stringCapacity !== null ||
      name === "string" ||
      TypeCheckUtils.isSizedStringName(name)
    );
  }

  /**
   * Whether an operand is stored as a C array, which C decays to a pointer to
   * its first element: a whole array (`pts`, not `pts[0]`), or a string,
   * whose `char` buffer is an array though it is not one of `dimensions`.
   * Such an argument never takes `&` -- its address is a pointer to the ARRAY.
   */
  static decaysToPointer(t: IOperandType | null): boolean {
    return t !== null && (t.dimensions.length > 0 || OperandTyper.isString(t));
  }

  /**
   * An array or a `string<N>`: a buffer of known size, which a variadic C
   * callee outside the scanf family may write through (ADR-071 Decision 2).
   * Unlike `decaysToPointer` it leaves out an unsized `string` -- `main`'s
   * `args[0]` -- which cnx does not assume such a callee writes.
   */
  static isSizedBuffer(t: IOperandType | null): boolean {
    return t !== null && (t.dimensions.length > 0 || t.stringCapacity !== null);
  }

  /**
   * ADR-057's scope-type predicate for the file being typed: the scope types
   * it declares or its include closure declares (#1724). The one answer 1.4
   * settled the file's symbols with and codegen qualifies with, so the typer
   * cannot see a sibling's scope type the file never includes.
   */
  /**
   * ADR-057's binding of a bare `name` written in `scopePath`: the scope's
   * own type's stored C name when this file sees one, else `name` (#2116).
   */
  private static scopeTypeCName(
    name: string,
    scopePath: string,
    ctx: ITypingContext,
  ): string {
    return OperandTyper.scopeTypeCNameIn(ctx)(scopePath, name) ?? name;
  }

  /** The stored C name of the scope type a bare name binds to, by identity */
  private static scopeTypeCNameIn(
    ctx: ITypingContext,
  ): (scopePath: string, name: string) => string | undefined {
    return (scopePath, name) =>
      ctx.program.scopeTypeOf(ctx.sourceFile, scopePath, name)
        ?.fullyQualifiedCName;
  }

  /**
   * Whether an operand is essentially Boolean: an applied relational or
   * logical operator, `!`, or a `bool`. A single bit of a scalar is not
   * (ADR-024: it is a bit index), and neither is an array of bools.
   */
  static isBoolean(t: IOperandType | null): boolean {
    if (t === null || t.dimensions.length > 0) return false;
    return (
      t.form.kind === "boolean" ||
      (t.typeName === "bool" && t.form.kind !== "bitRange")
    );
  }

  /** The essential category of a cnx type name: decided here, once (G8) */
  static categoryOf(typeName: string | null): TEssentialCategory {
    if (typeName === null) return "none";
    if (typeName === "bool") return "boolean";
    if (typeName === "char") return "character";
    // TypeCheckUtils' lists, not a second spelling of them (#1760 review)
    if (TypeCheckUtils.isUnsigned(typeName)) return "unsigned";
    if (TypeCheckUtils.isSigned(typeName)) return "signed";
    if (TypeCheckUtils.isFloat(typeName)) return "floating";
    return "none";
  }

  // --------------------------------------------------------------------------
  // Levels
  // --------------------------------------------------------------------------

  static isBooleanLevel(expr: TExpressionOf<"binary">): boolean {
    return (
      expr.level === "or" ||
      expr.level === "and" ||
      expr.level === "equality" ||
      expr.level === "relational"
    );
  }

  /**
   * The composite operator level (`*`, `+`, `&`, `^`, `|`) an expression IS,
   * through single-child chains and `wrappedOperand`, or null. The same
   * descent `valueLeaves` flattens, for a rule that needs the level itself --
   * Rule 10.4's category of an operand that is an operation (#1760 review).
   */
  static compositeLevelOf(expr: TExpression): TExpressionOf<"binary"> | null {
    if (OperandTyper.isCompositeLevel(expr)) return expr;
    const operand = OperandTyper.wrappedOperand(expr);
    return operand === null ? null : OperandTyper.compositeLevelOf(operand);
  }

  private static isCompositeLevel(
    expr: TExpression,
  ): expr is TExpressionOf<"binary"> {
    return (
      expr.kind === "binary" &&
      (expr.level === "bitwiseOr" ||
        expr.level === "bitwiseXor" ||
        expr.level === "bitwiseAnd" ||
        expr.level === "additive" ||
        expr.level === "multiplicative")
    );
  }

  private static identifierType(
    expr: TExpressionOf<"identifier">,
    ctx: ITypingContext,
  ): IOperandType | null {
    const binding = ctx.program.bindValue(
      ctx.sourceFile,
      null,
      expr.name,
      OperandTyper.positionOf(expr),
    );
    const macro = OperandTyper.headerMacroType(binding, expr.name, ctx);
    if (macro) return macro;
    if (binding === null) {
      const register = OperandTyper.registerNamed(
        expr.name,
        OperandTyper.scopePathAt(expr.span, ctx),
        ctx,
      );
      return register === null
        ? null
        : OperandTyper.registerValue(register, ctx);
    }
    const bound = OperandTyper.boundValue(binding, ctx);
    if (bound !== null || binding.kind !== "foreign") return bound;
    return OperandTyper.headerFunctionValue(expr.name, ctx);
  }

  /**
   * #1498: a C or C++ header's function named without a call after it --
   * the function itself, which converts to no value of another type
   */
  private static headerFunctionValue(
    name: string,
    ctx: ITypingContext,
  ): IOperandType | null {
    return OperandTyper.headerNamesFunction(name, ctx)
      ? ForeignTypeFacts.cFunctionPointerValue(name)
      : null;
  }

  private static positionOf(node: TExpression): {
    line: number;
    column: number;
  } {
    return { line: node.span.line, column: node.span.column };
  }

  // --------------------------------------------------------------------------
  // Leaves
  // --------------------------------------------------------------------------

  /** A character constant, written inline or as a header macro's expansion */
  private static characterLiteral(): IOperandType {
    return {
      ...OperandTyper.plain("char"),
      category: "character",
      bitWidth: 8,
      form: {
        kind: "literal",
        literal: "char",
        negated: false,
        suffixed: false,
      },
    };
  }

  private static literalType(
    expr: TExpressionOf<"literal">,
  ): IOperandType | null {
    const text = expr.text;
    if (text.startsWith("'")) return OperandTyper.characterLiteral();
    const typeName = LiteralUtils.typeOf(text);
    if (typeName === null) return null;
    if (typeName === "bool") {
      return {
        ...OperandTyper.plain("bool"),
        category: "boolean",
        form: {
          kind: "literal",
          literal: "bool",
          negated: false,
          suffixed: false,
        },
      };
    }
    const floatParts = LiteralUtils.floatLiteralParts(text);
    if (floatParts !== null) {
      return {
        ...OperandTyper.plain(typeName),
        category: "floating",
        form: {
          kind: "literal",
          literal: "float",
          negated: false,
          suffixed: floatParts.unsuffixed !== text,
        },
      };
    }
    // An unsuffixed integer has no essential category of its own (ADR-052);
    // a suffixed one takes its suffix's (R2).
    const suffixed = typeName !== "int";
    return {
      ...OperandTyper.plain(typeName),
      category: suffixed ? OperandTyper.categoryOf(typeName) : "none",
      bitWidth: suffixed ? OperandTyper.widthOf(typeName) : null,
      form: { kind: "literal", literal: "integer", negated: false, suffixed },
    };
  }

  /**
   * ADR-044: the modifier a cast writes, `(clamp u16)` or `(wrap(0, 9) u8)`,
   * with its bounds as 1.4 settled them; null for a cast that writes none,
   * which keeps its operand's
   */
  static writtenOverflowOf(
    cast: TExpressionOf<"cast">,
    ctx: ITypingContext,
  ): IOperationOverflow | null {
    if (cast.overflow === null) return null;
    return {
      overflow: cast.overflow,
      overflowBounds:
        cast.overflowBounds === null
          ? null
          : ctx.program.overflowBoundsAt(
              ctx.sourceFile,
              cast.overflowBounds.span,
            ),
    };
  }

  private static castType(
    expr: TExpressionOf<"cast">,
    ctx: ITypingContext,
  ): IOperandType | null {
    const inner = OperandTyper.typeOf(expr.operand, ctx);
    const target = OperandTyper.typeOfWritten(
      expr.type,
      ctx,
      OperandTyper.positionOf(expr),
    );
    if (target === null) return null;
    return {
      ...target,
      // ADR-044: a cast keeps its operand's behavior unless it writes its own,
      // and its bounds with it
      ...(OperandTyper.writtenOverflowOf(expr, ctx) ?? {
        overflow: inner?.overflow ?? null,
        overflowBounds: inner?.overflowBounds ?? null,
      }),
      binding: null,
      hasSideEffect: OperandTyper.hasSideEffect(expr.operand, ctx),
      volatileAccess: false,
      form: {
        kind: "cast",
        ofLiteral:
          expr.overflow === null &&
          (inner?.form.kind === "literal" ||
            (inner?.form.kind === "cast" && inner.form.ofLiteral)),
      },
    };
  }

  /**
   * The scope path enclosing a node, from Program's lexical frames: the one
   * answer to "which scope is this in", which ADR-057 name lookups start from.
   */
  static scopePathAt(
    at: { line: number; column: number },
    ctx: ITypingContext,
  ): string {
    return ctx.program.lexicalFrameAt(ctx.sourceFile, at).scopePath;
  }

  /**
   * A written type -- a cast's, a declaration's -- resolved by the one
   * ladder (`TypeNameLadder`), so `this.T`, `global.T`, `Scope.T` and a bare `T`
   * name what they name everywhere else; qualifying the source text by hand
   * read `this.EMode` as a type called `this_EMode`.
   *
   * An array type is its element's type with the written dimensions (#1668
   * review: `EColor[2]` had no type at all, so its elements' bare enum
   * members lost their anchor).
   */
  /**
   * ADR-044: a declared type with the modifier written beside it -- a
   * variable's, or a function's for its result -- and the bounds 1.4
   * settled for it (#2602). An array's modifier is each element's.
   */
  static withOverflow(
    written: IOperandType | null,
    overflow: TOverflowBehavior | null,
    bounds: IOverflowBoundsSyntax | null,
    ctx: ITypingContext,
  ): IOperandType | null {
    if (written === null || overflow === null) return written;
    return {
      ...written,
      overflow,
      overflowBounds:
        bounds === null
          ? null
          : ctx.program.overflowBoundsAt(ctx.sourceFile, bounds.span),
    };
  }

  /**
   * The name a written named type resolves to: ADR-057's ladder over the
   * program's one answer, as for every `TypeNameLadder` caller; null for a
   * type that is not a named one. `typeOfWritten` types a named type by it,
   * and a diagnostic about one finds its declaration by it, so one spelling
   * is never resolved two ways (#2726 review).
   */
  static writtenTypeName(
    type: TTypeSyntax,
    ctx: ITypingContext,
    at: { line: number; column: number },
  ): INamedTypeResolution | null {
    return TypeNameLadder.classifyNamed(
      type,
      ctx.program.lexicalFrameAt(ctx.sourceFile, at).scopePath,
      {
        scopeTypeCName: OperandTyper.scopeTypeCNameIn(ctx),
        qualifiedTypeName: (written: string) =>
          ctx.program.qualifiedTypeName(ctx.sourceFile, written),
        memberCName: (scopePath: string, name: string) =>
          ctx.program.memberOf(ctx.sourceFile, scopePath, name)
            ?.fullyQualifiedCName,
      },
    );
  }

  /**
   * What a written type names that no value has, by the name the ladder
   * `typeOfWritten` reads resolves it to: a header's `void` or function type,
   * as 1.4 reads it. A cnx type the file sees -- a scope's own, which a bare
   * name finds before a header's -- is never one, and `global.T` names the
   * header's.
   */
  static noValueOfWritten(
    type: TTypeSyntax,
    ctx: ITypingContext,
    at: { line: number; column: number },
  ): { readonly cName: string; readonly noValue: "void" | "function" } | null {
    const cName = OperandTyper.writtenTypeName(type, ctx, at)?.name ?? null;
    if (cName === null || OperandTyper.declaresNamedType(cName, ctx)) {
      return null;
    }
    const noValue =
      OperandTyper.headerReader(ctx)(cName, true)?.noValue ?? null;
    return noValue === null ? null : { cName, noValue };
  }

  static typeOfWritten(
    type: TTypeSyntax,
    ctx: ITypingContext,
    at: { line: number; column: number },
  ): IOperandType | null {
    if (type.kind === "array") {
      const element = OperandTyper.typeOfWritten(type.element, ctx, at);
      if (element === null) return null;
      return {
        ...element,
        dimensions: [
          ...OperandTyper.settledSizes(type.dimensions, ctx),
          ...element.dimensions,
        ],
      };
    }
    // A keyword types as a chain's head of it does: ADR-040's `ISR` is one,
    // a function pointer (#1498 review: a declaration of one was untyped,
    // so `ISR handler <- 5;` was not judged where `handler <- 5;` was)
    const keyword =
      type.kind === "primitive" ? TypeHead.primitive(type.name) : null;
    if (keyword !== null) return OperandTyper.fromType(keyword, [], ctx);
    // #1498: a `string<N>` place has a type like any other; a bare `string`
    // states no capacity, and stays unsettled
    if (type.kind === "string") {
      return type.capacity === null
        ? null
        : OperandTyper.fromType(
            { kind: "string", capacity: Number(type.capacity) },
            [],
            ctx,
          );
    }
    // Whether the name is a cnx type this file sees is `declaresNamedType`
    // (#1668 review: the trio was spelled out here by hand)
    const cName = OperandTyper.writtenTypeName(type, ctx, at)?.name ?? null;
    if (cName !== null && OperandTyper.declaresNamedType(cName, ctx)) {
      return OperandTyper.fromType({ kind: "struct", name: cName }, [], ctx);
    }
    // #1498: a function named as a type is its ADR-029 callback type, by the
    // symbol 1.4 settled the name to
    if (
      cName !== null &&
      ctx.program.symbolByCName(cName)?.kind === "function"
    ) {
      return OperandTyper.callbackValueOf(cName, ctx);
    }
    // A header's type, by the name the ladder resolved, never the spelling:
    // `global.uint8_t` is `uint8_t` (#2726 review)
    return OperandTyper.headerTypeNamed(cName ?? type.text, ctx);
  }

  /**
   * A declaration's type: its written type, with the sizes a scope member
   * may still write after its name (`u8 TABLE[4]`, the C-style form ADR-036
   * reproduces there), which C places after the written type's own and
   * before those of a C typedef the type names (#1754 review)
   */
  static typeOfDeclaration(
    declaration: IVariableDeclarationSyntax,
    ctx: ITypingContext,
  ): IOperandType | null {
    const type = declaration.type;
    if (declaration.dimensions.length === 0) {
      return OperandTyper.typeOfWritten(type, ctx, declaration.span);
    }
    const element = OperandTyper.typeOfWritten(
      type.kind === "array" ? type.element : type,
      ctx,
      declaration.span,
    );
    if (element === null) return null;
    return {
      ...element,
      dimensions: [
        ...OperandTyper.settledSizes(
          type.kind === "array" ? type.dimensions : [],
          ctx,
        ),
        ...OperandTyper.settledSizes(declaration.dimensions, ctx),
        ...element.dimensions,
      ],
    };
  }

  /**
   * #1175: each written size as 1.4 settles a declared one -- never the
   * source text, which named what C cannot see. An omitted size is `""`.
   */
  private static settledSizes(
    sizes: ReadonlyArray<TExpression | null>,
    ctx: ITypingContext,
  ): Array<number | string> {
    const env = ConstantFold.environment(ctx.program, ctx.sourceFile);
    return sizes.map((size) =>
      size ? ConstantFold.dimension(ConstExprLowering.lower(size), env) : "",
    );
  }

  /** A bound name's value: a local, a variable, or a header's variable */
  private static boundValue(
    binding: TValueBinding,
    ctx: ITypingContext,
  ): IOperandType | null {
    switch (binding.kind) {
      case "local": {
        const d = binding.declaration;
        return {
          ...OperandTyper.fromType(d.type, d.arrayDimensions, ctx),
          overflow: d.overflowBehavior,
          overflowBounds: d.overflowBounds,
          hasSideEffect: d.isVolatile,
          volatileAccess: d.isVolatile,
          binding,
        };
      }
      case "variable": {
        const s = binding.symbol;
        return {
          ...OperandTyper.fromType(s.type, s.arrayDimensions ?? [], ctx),
          overflow: s.overflowBehavior,
          overflowBounds: s.overflowBounds,
          hasSideEffect: s.isVolatile,
          volatileAccess: s.isVolatile,
          binding,
        };
      }
      case "foreign": {
        const t = ForeignTypeFacts.variableOperand(
          binding.name,
          ctx.symbolTable,
          OperandTyper.target(ctx),
        );
        return t ? { ...t, binding } : null;
      }
      case "function":
        return {
          ...OperandTyper.callbackValueOf(
            binding.symbol.fullyQualifiedCName,
            ctx,
          ),
          binding,
        };
      case "scope":
        return null;
    }
  }

  /**
   * #1498: a function named without a call is a value of its ADR-029
   * callback type -- the function itself is that type -- so every rule that
   * types a value sees what it is, not an untyped value it skips
   */
  private static callbackValueOf(
    cName: string,
    ctx: ITypingContext,
  ): IOperandType {
    return OperandTyper.fromType({ kind: "callback", name: cName }, [], ctx);
  }

  /**
   * A cnx type, as a declaration states it: a bound variable's, and the
   * parameter a call argument lands in (#1754)
   */
  static fromType(
    type: TType,
    dimensions: ReadonlyArray<number | string>,
    ctx: ITypingContext,
  ): IOperandType {
    // #2531: a header's type named in a declaration is the one the file
    // that wrote it reads, which 1.4 recorded; this file's own headers may
    // declare the name differently. One with no record is read by its name
    // in this file's headers, through 1.4's reader: 1.3 guesses a named
    // type's kind from its spelling (#1720), so a name no cnx type of this
    // file claims, and that is a C type or a header's, is a header's too
    // (#1668 review: it was untyped, and `x * i` went to an integer clamp
    // helper).
    // ADR-040: an ISR is a function pointer, `void (*)(void)`. The name is
    // reserved (a built-in type), and decides it whatever kind 1.3 guessed
    // from the spelling -- a declared `ISR` settles as a named type (#1720),
    // a keyword as an external one -- and before a header is asked
    if (
      type.kind !== "array" &&
      TypeResolver.getTypeName(type) === ISR_TYPE_NAME
    ) {
      return ForeignTypeFacts.cFunctionPointerValue(ISR_TYPE_NAME, dimensions);
    }
    const header = HeaderReading.ofType(type, OperandTyper.headerReader(ctx));
    if (header !== null) {
      return OperandTyper.headerOperand(
        TypeResolver.getTypeName(type),
        header,
        dimensions,
      );
    }
    if (type.kind === "array") {
      return OperandTyper.fromType(
        type.elementType,
        [...type.dimensions, ...dimensions],
        ctx,
      );
    }
    const typeName = TypeResolver.getTypeName(type);
    const base = { ...OperandTyper.plain(typeName), dimensions };
    switch (type.kind) {
      case "primitive":
        return { ...OperandTyper.primitive(typeName), dimensions };
      case "string":
        return { ...base, stringCapacity: type.capacity };
      case "struct":
      case "enum":
      case "bitmap":
        return { ...base, ...OperandTyper.namedFacts(type.name, ctx) };
      case "callback":
        return { ...base, callbackTypeName: type.name };
      default:
        return base;
    }
  }

  /**
   * A header's type named `name`, as `reading` reads it: the one answer for
   * a settled type (`fromType`) and a written one (`headerTypeNamed`), which
   * typed an array of function pointers, and a pointer typedef, two ways
   * (#1498 review)
   */
  private static headerOperand(
    name: string,
    reading: IHeaderTypeReading,
    dimensions: ReadonlyArray<number | string>,
  ): IOperandType {
    // A function pointer first: an array of them reads as an array of
    // nothing the walk types (#1498 review: `operation_t[2]` was untyped)
    const held = ForeignTypeFacts.readFunctionPointer(
      name,
      reading,
      dimensions,
    );
    if (held !== null) return held;
    const foreign = ForeignTypeFacts.readOperand(reading, dimensions);
    if (foreign) return { ...foreign, form: DECLARED };
    // #2497: one the typer cannot read -- the typedef walk stops at a `*`,
    // so a pointer typedef, and a C++ template's instance
    // (`Vector<uint32_t>`)
    return {
      ...OperandTyper.plain(name),
      dimensions,
      unreadHeaderType: true,
    };
  }

  /** Whether this file sees `name` declared as a cnx struct, enum or bitmap */
  private static declaresNamedType(name: string, ctx: ITypingContext): boolean {
    const symbols = ctx.symbols;
    return (
      symbols.knownStructs.has(name) ||
      symbols.knownEnums.has(name) ||
      symbols.knownBitmaps.has(name)
    );
  }

  /**
   * What a named cnx type is, from the names this file sees declared.
   * Never from `TType.kind`: 1.3 guesses a named type's kind from its
   * spelling, so an enum not named `E...` and every bitmap settle as a
   * struct (#1720).
   */
  private static namedFacts(
    name: string,
    ctx: ITypingContext,
  ): Pick<
    IOperandType,
    | "category"
    | "enumTypeName"
    | "bitmapTypeName"
    | "structTypeName"
    | "handleTypeName"
    | "bitWidth"
  > {
    if (ctx.symbols.knownEnums.has(name)) {
      return {
        category: "enum",
        enumTypeName: name,
        bitmapTypeName: null,
        structTypeName: null,
        handleTypeName: null,
        bitWidth: null,
      };
    }
    // ADR-034: a bitmap converts as the unsigned integer that holds it, so
    // it carries its width, as that integer would (#1498)
    if (ctx.symbols.knownBitmaps.has(name)) {
      return {
        category: "none",
        enumTypeName: null,
        bitmapTypeName: name,
        structTypeName: null,
        handleTypeName: null,
        bitWidth: ctx.symbols.bitmapBitWidth.get(name) ?? null,
      };
    }
    return {
      category: "none",
      enumTypeName: null,
      bitmapTypeName: null,
      // #1498: a header's struct is named by the walk that reads its type
      structTypeName: ctx.symbols.knownStructs.has(name) ? name : null,
      handleTypeName: null,
      bitWidth: null,
    };
  }

  // --------------------------------------------------------------------------
  // Chains
  // --------------------------------------------------------------------------

  /**
   * A chain's head: a `this.`/`global.` root has its first `.name` in the
   * chain's first op. An assignment target is lowered to the same shape.
   */
  private static chainStart(
    chain: TExpression,
    ctx: ITypingContext,
  ): IChainStart {
    const at = OperandTyper.positionOf(chain);
    const head = ExpressionShape.headOf(chain);
    const rest = head.ops.slice(head.opsConsumed);
    if (head.root !== null) {
      if (head.identifier === null) {
        return { binding: null, value: UNKNOWN, ops: [] };
      }
      return OperandTyper.rootedStart(
        head.root,
        head.identifier.name,
        rest,
        at,
        ctx,
      );
    }
    if (head.identifier !== null) {
      return OperandTyper.namedStart(head.identifier.name, rest, at, ctx);
    }
    return OperandTyper.primaryStart(head.primary, rest, ctx);
  }

  /**
   * A chain's primary that is not a name, and its parenthesized postfix facts
   * when it is one. A string literal standing alone is the untyped value
   * ADR-045 lands by its own rules, but one the chain goes on from,
   * `"hi"[0]`, is read as the string it is: a `string<N>` of its own length,
   * so its character is typed as any string's is. A parenthesized postfix
   * prefix is typed once here, and its final step and bit-field status travel
   * with the start so the outer walk reads them instead of typing it again.
   */
  private static primaryStart(
    primary: TExpression,
    ops: TChainOps,
    ctx: ITypingContext,
  ): IChainStart {
    if (
      ops.length > 0 &&
      primary.kind === "literal" &&
      primary.text.startsWith('"')
    ) {
      const length = StringUtils.literalLength(primary.text);
      const t = OperandTyper.fromType(TTypeUtils.createString(length), [], ctx);
      return {
        binding: null,
        value: t ? { k: "value", t, registerMember: null } : UNKNOWN,
        ops,
      };
    }
    if (primary.kind === "parenthesized") {
      const inner = ExpressionShape.unparenthesized(primary);
      if (inner.kind === "postfix") {
        const walked = OperandTyper.walkChain(inner, ctx);
        return {
          binding: null,
          value: walked.last
            ? { k: "value", t: walked.last, registerMember: null }
            : UNKNOWN,
          ops,
          prefix: {
            lastStep: walked.typing.steps.at(-1),
            bitFieldKind: walked.typing.endsOnBitField,
          },
        };
      }
    }
    const t = OperandTyper.typeOf(primary, ctx);
    return {
      binding: null,
      value: t ? { k: "value", t, registerMember: null } : UNKNOWN,
      ops,
    };
  }

  /** `this.name` or `global.name`, with that first member consumed */
  private static rootedStart(
    root: "this" | "global",
    name: string,
    ops: TChainOps,
    at: { line: number; column: number },
    ctx: ITypingContext,
  ): IChainStart {
    const binding = ctx.program.bindValue(ctx.sourceFile, root, name, at);
    // `global.NAME` names what a bare NAME names at file scope, a header
    // macro included (#1688); a `this.` name is the scope's own member
    if (root === "global") {
      const macro = OperandTyper.macroStart(binding, name, ops, ctx);
      if (macro) return macro;
    }
    if (binding?.kind === "scope") {
      return {
        binding,
        value: { k: "scope", scopePath: binding.scopePath },
        ops,
      };
    }
    if (binding?.kind === "foreign") {
      return OperandTyper.foreignStart(binding, name, ops, ctx);
    }
    // A function is typed by the call that follows it, as it was before the
    // binder named it (#1760 review)
    const valued = OperandTyper.valueStart(binding, ops, ctx);
    if (valued) return valued;
    const scopePath =
      root === "this"
        ? ctx.program.lexicalFrameAt(ctx.sourceFile, at).scopePath
        : "";
    return {
      binding: null,
      value: OperandTyper.memberOfScope(scopePath, name, ctx),
      ops,
    };
  }

  /**
   * A chain starting at a binding that holds a value: a local or a variable.
   * An allow-list (#2115): a function is typed by the call after it, a scope
   * and a foreign name each have their own start.
   */
  private static valueStart(
    binding: TValueBinding | null,
    ops: TChainOps,
    ctx: ITypingContext,
  ): IChainStart | null {
    if (binding?.kind !== "local" && binding?.kind !== "variable") return null;
    const t = OperandTyper.boundValue(binding, ctx);
    return {
      binding,
      value: t ? { k: "value", t, registerMember: null } : UNKNOWN,
      ops,
    };
  }

  /** A bare name at the head of a chain */
  private static namedStart(
    name: string,
    ops: TChainOps,
    at: { line: number; column: number },
    ctx: ITypingContext,
  ): IChainStart {
    const binding = ctx.program.bindValue(ctx.sourceFile, null, name, at);
    if (binding?.kind === "scope") {
      return {
        binding,
        value: { k: "scope", scopePath: binding.scopePath },
        ops,
      };
    }
    const valued = OperandTyper.valueStart(binding, ops, ctx);
    if (valued) return valued;

    const scopePath = ctx.program.lexicalFrameAt(ctx.sourceFile, at).scopePath;
    // A function called, or subscripted: a type takes no subscript in an
    // expression, so `handler[0, 8]` reads the function (#2065)
    const nextIsCall = ops[0] !== undefined && OperandTyper.isCall(ops[0]);
    if (nextIsCall || ops[0]?.kind === "subscript") {
      const fn = ctx.program.resolveFunction(ctx.sourceFile, name, scopePath);
      if (fn)
        return {
          binding: null,
          value: {
            k: "function",
            cName: fn.fullyQualifiedCName,
            returnType: fn.returnType,
            returnOverflow: fn.returnOverflowBehavior,
            returnOverflowBounds: fn.returnOverflowBounds,
          },
          ops,
        };
    }
    const symbols = ctx.symbols;
    // ADR-057's qualification, the program's one answer: a scope's own type
    // shadows a global one of the name, whatever kind each is (#1668 review:
    // an enums-only predicate let a global enum through a scope's struct)
    const enumCName = OperandTyper.scopeTypeCName(name, scopePath, ctx);
    if (symbols.knownEnums.has(enumCName)) {
      return { binding: null, value: { k: "enumType", name: enumCName }, ops };
    }
    const registerCName = OperandTyper.registerNamed(name, scopePath, ctx);
    if (registerCName !== null) {
      return {
        binding: null,
        value: { k: "register", name: registerCName },
        ops,
      };
    }
    return (
      OperandTyper.macroStart(binding, name, ops, ctx) ??
      OperandTyper.typeOrForeignStart(binding, name, scopePath, ops, ctx)
    );
  }

  /** A type named at a chain's head, else a header's name */
  private static typeOrForeignStart(
    binding: TValueBinding | null,
    name: string,
    scopePath: string,
    ops: TChainOps,
    ctx: ITypingContext,
  ): IChainStart {
    // A header's type binds as its name does, but names no value: `Cfg`. A
    // value wins a name it shares with a type: a scope's function shadows a
    // global type (ADR-057, #1281), a header's `stat()` its `struct stat` (C
    // keeps tags apart), and a class's static member is no field (`Dev.make`)
    const namesType =
      (binding === null || binding.kind === "foreign") &&
      !OperandTyper.headerNamesValue(name, ctx) &&
      !OperandTyper.namesStaticMember(name, ops, ctx);
    const type = namesType ? OperandTyper.typeHead(name, scopePath, ctx) : null;
    if (type !== null) {
      return { binding: null, value: { k: "type", t: type }, ops };
    }
    if (binding?.kind === "foreign") {
      return OperandTyper.foreignStart(binding, name, ops, ctx);
    }
    return {
      binding: null,
      value: { k: "foreignPath", owner: undefined, path: [name] },
      ops,
    };
  }

  /** #1975 review: whether a header declares a function or variable `name` */
  private static headerNamesValue(name: string, ctx: ITypingContext): boolean {
    return [
      ...ctx.symbolTable.getCOverloads(name),
      ...ctx.symbolTable.getCppOverloads(name),
    ].some(
      (symbol) => symbol.kind === "function" || symbol.kind === "variable",
    );
  }

  /** #1498: whether a header declares `name` as a function and not a variable */
  private static headerNamesFunction(
    name: string,
    ctx: ITypingContext,
  ): boolean {
    const symbols = [
      ...ctx.symbolTable.getCOverloads(name),
      ...ctx.symbolTable.getCppOverloads(name),
    ];
    return (
      symbols.some((symbol) => symbol.kind === "function") &&
      !symbols.some((symbol) => symbol.kind === "variable")
    );
  }

  /** #1975 review: `Dev.make(3)`, `Dev.LIMIT` -- a C++ class's static member */
  private static namesStaticMember(
    name: string,
    ops: TChainOps,
    ctx: ITypingContext,
  ): boolean {
    const first = ops[0];
    // #2116: the member `name` declares, found by (owner, member)
    return (
      first?.kind === "member" &&
      ForeignTypeFacts.cppPath(ctx.symbolTable, undefined, [
        name,
        first.name,
      ]).some(
        (symbol) => symbol.kind === "function" || symbol.kind === "variable",
      )
    );
  }

  /**
   * Whether `expr` names a header's integer macro, which has no category, as
   * an unsuffixed literal has none (ADR-024). One that C defines as a Boolean
   * is a bool, not a number.
   */
  static isIntegerMacro(expr: TExpression, ctx: ITypingContext): boolean {
    if (expr.kind !== "identifier") return false;
    const macro = ctx.program.headerMacro(ctx.sourceFile, expr.name);
    return macro?.kind === "integer" && macro.isBoolean !== true;
  }

  /** A chain that is a floating or unreadable header macro named alone */
  private static macroStart(
    binding: TValueBinding | null,
    name: string,
    ops: TChainOps,
    ctx: ITypingContext,
  ): IChainStart | null {
    if (ops.length !== 0) return null;
    const t = OperandTyper.headerMacroType(binding, name, ctx);
    return t
      ? { binding: null, value: { k: "value", t, registerMember: null }, ops }
      : null;
  }

  /**
   * The one precedence for a name a header macro may define (#1688, ADR-024):
   * a cnx declaration of the name wins; a macro wins over a header
   * declaration, as the preprocessor replaces it before C sees one. Null for
   * an integer macro, which keeps an unsuffixed literal's untyped path. A
   * name nothing declares, in a file whose macros were not all read, may be
   * a macro of any type, so it is unreadable (#1688 review)
   */
  private static headerMacroType(
    binding: TValueBinding | null,
    name: string,
    ctx: ITypingContext,
  ): IOperandType | null {
    if (binding !== null && binding.kind !== "foreign") return null;
    const macro = ctx.program.headerMacro(ctx.sourceFile, name);
    const unread =
      macro === null &&
      binding === null &&
      ctx.program.headerMacrosUnread(ctx.sourceFile);
    return OperandTyper.macroOperand(unread ? UNREAD_MACRO : macro);
  }

  /**
   * A floating, character, Boolean or unreadable header macro's type; null
   * for an integer one. #2484 review: a macro whose outermost operator is
   * `&&` or `||` is a Boolean, as the same expression written inline is.
   */
  private static macroOperand(macro: THeaderMacro | null): IOperandType | null {
    if (macro?.kind === "integer" && macro.isBoolean === true) {
      return {
        ...OperandTyper.plain("bool"),
        category: "boolean",
        form: { kind: "foreign", indeterminate: false },
      };
    }
    if (macro === null || macro.kind === "integer") return null;
    if (macro.kind === "character") return OperandTyper.characterLiteral();
    if (macro.kind === "unreadable") {
      return { ...OperandTyper.plain(null), form: { kind: "unreadableMacro" } };
    }
    return {
      ...OperandTyper.plain(macro.typeName),
      category: "floating",
      form: { kind: "foreign", indeterminate: false },
    };
  }

  /**
   * A header's name at the head of a chain, bare or as `global.name`: its
   * variable's type, or a path a following call or member resolves (a
   * function, a namespace). One arm for both spellings (#1668 review:
   * `global.cGetF()` stopped at an untyped root).
   */
  private static foreignStart(
    binding: TValueBinding,
    name: string,
    ops: TChainOps,
    ctx: ITypingContext,
  ): IChainStart {
    // #2543: a function-pointer variable, which a call after it calls
    const pointer = ForeignTypeFacts.functionPointerVariable(
      name,
      ctx.symbolTable,
    );
    if (pointer !== undefined) {
      return {
        binding,
        value: {
          k: "foreignFunction",
          cType: pointer,
          result: ForeignTypeFacts.callResult(
            pointer,
            ctx.symbolTable,
            OperandTyper.target(ctx),
          ),
        },
        ops,
      };
    }
    const t = OperandTyper.boundValue(binding, ctx);
    return {
      binding,
      value: t
        ? { k: "value", t, registerMember: null }
        : { k: "foreignPath", owner: undefined, path: [name] },
      ops,
    };
  }

  /** What `Scope.name` denotes: a member, a function, an enum or a register */
  private static memberOfScope(
    scopePath: string,
    name: string,
    ctx: ITypingContext,
  ): TChainValue {
    const symbol = ctx.program.memberOf(ctx.sourceFile, scopePath, name);
    switch (symbol?.kind) {
      case "variable": {
        const t = OperandTyper.boundValue({ kind: "variable", symbol }, ctx);
        return t ? { k: "value", t, registerMember: null } : UNKNOWN;
      }
      case "function":
        return {
          k: "function",
          cName: symbol.fullyQualifiedCName,
          returnType: symbol.returnType,
          returnOverflow: symbol.returnOverflowBehavior,
          returnOverflowBounds: symbol.returnOverflowBounds,
        };
      case "enum":
        return { k: "enumType", name: symbol.fullyQualifiedCName };
      case "register":
        // a register type falls through to the named-type answer below
        if (RegisterInstance.isInstance(symbol)) {
          return { k: "register", name: symbol.fullyQualifiedCName };
        }
        break;
      default:
        break;
    }
    // A scope declares no member of the name, so no type answers it either
    const cName =
      symbol?.fullyQualifiedCName ?? (scopePath === "" ? name : null);
    if (cName === null) return UNKNOWN;
    // #1975 review: `Geo.Box`, `this.P`, `global.Point` name a type as a bare
    // `Point` does, so they answer its length properties alike
    const type = OperandTyper.namedTypeOf(cName, ctx);
    return type === null ? UNKNOWN : { k: "type", t: type };
  }

  private static applyOp(
    current: TChainValue,
    op: TPostfixOpSyntax,
    ctx: ITypingContext,
    bitField: TBitFieldKind,
  ): {
    next: TChainValue;
    subscript: TSubscriptKind | null;
    subscriptRejection: TSubscriptRejection | null;
    bitField: TBitFieldKind;
  } {
    const nextBitField = OperandTyper.bitFieldKind(current, op, ctx);
    const onBitField = bitField !== null;
    switch (op.kind) {
      case "member":
        return {
          next: OperandTyper.memberOf(current, op.name, ctx, onBitField),
          subscript: null,
          subscriptRejection: null,
          bitField: nextBitField,
        };
      case "subscript":
        return {
          ...OperandTyper.subscriptOf(current, op, ctx, bitField),
          bitField: nextBitField,
        };
      case "call":
        return {
          next: OperandTyper.callOf(current, ctx),
          subscript: null,
          subscriptRejection: null,
          bitField: nextBitField,
        };
      case "missing":
        return {
          next: UNKNOWN,
          subscript: null,
          subscriptRejection: null,
          bitField: nextBitField,
        };
    }
  }

  /** The bit-field kind a chain started on, through a grouped prefix */
  private static startBitField(start: IChainStart): TBitFieldKind {
    return start.prefix?.bitFieldKind ?? null;
  }

  private static isCall(op: TPostfixOpSyntax): boolean {
    return op.kind === "call";
  }

  /** A member named of a type: its field's type, or a header enum's member */
  private static memberOfType(
    t: IOperandType,
    member: string,
    ctx: ITypingContext,
    onBitField: boolean,
  ): TChainValue {
    // A header enum names its members first (`Color.Red`), as a cnx enum
    // does; only a length property measures it. It stays the header's enum,
    // which ADR-017 does not type (no `enumTypeName`)
    if (t.category === "enum" && !LengthProperty.isLength(member)) {
      return {
        k: "value",
        registerMember: null,
        t: { ...t, form: { kind: "enumMember" } },
      };
    }
    // `Point.memory_byte_length` is a value; `Point.y` names the field's
    // type, still no value
    if (OperandTyper.readsProperty(t, member, ctx)) {
      return OperandTyper.propertyOf(t, member, true, onBitField);
    }
    // ADR-072: a register type names no field; only a value of it -- a
    // register parameter -- reaches its members (E0897 reports the type)
    if (
      t.typeName !== null &&
      RegisterInstance.isType(ctx.program.symbolByCName(t.typeName))
    ) {
      return UNKNOWN;
    }
    const field = OperandTyper.fieldOf(t, member, ctx, false);
    return field.k === "value" ? { k: "type", t: field.t } : field;
  }

  /**
   * A member of a register: of an instance (`GPIO1.DR`), or of the type a
   * register parameter names (`port.DR`, ADR-072). Its access rules apply
   * to it whatever its type (#2155 review 8).
   */
  private static registerMemberOf(
    register: string,
    info: IRegisterMemberSymbol,
    ctx: ITypingContext,
  ): TChainValue {
    // #2155 review 8: the member is named whatever its type, so its
    // access rules apply to it
    const registerMember = {
      register,
      cName: info.fullyQualifiedCName,
    };
    // #1514: whether it names a bitmap is asked of the names this file
    // SEES, so an included bitmap counts
    const bitmap = DeclaredTypeFacts.registerMemberBitmap(
      ctx.symbols,
      registerMember.cName,
    );
    if (bitmap !== null) {
      const t = {
        ...OperandTyper.plain(bitmap),
        bitmapTypeName: bitmap,
      };
      return { k: "value", registerMember, t };
    }
    const cType = ctx.symbols.registerMemberCTypes.get(registerMember.cName);
    // A register this file's view does not hold. `global.` cannot reach
    // one (E0427); `this.` through a scope spanned from an un-included
    // file still can, at exit 0 (#2275). Named, so its access rules apply,
    // of unknown type -- TODO(#2275): unreachable once that is rejected
    if (cType === undefined) {
      return { k: "value", registerMember, t: OperandTyper.plain(null) };
    }
    // A member records its C spelling (`uint16_t`)
    const foreign = OperandTyper.headerTypeNamed(cType, ctx);
    if (foreign !== null) {
      return {
        k: "value",
        registerMember,
        t: { ...foreign, form: DECLARED },
      };
    }
    // A cnx enum types the member as that enum (#2155 review 9)
    const named = OperandTyper.namedFacts(cType, ctx);
    const t =
      named.category === "enum"
        ? { ...OperandTyper.plain(cType), ...named }
        : OperandTyper.plain(null);
    return { k: "value", registerMember, t };
  }

  private static memberOf(
    current: TChainValue,
    member: string,
    ctx: ITypingContext,
    onBitField: boolean,
  ): TChainValue {
    switch (current.k) {
      case "scope":
        return OperandTyper.memberOfScope(current.scopePath, member, ctx);
      case "type":
        return OperandTyper.memberOfType(current.t, member, ctx, onBitField);
      case "enumType":
        if (OperandTyper.enumReadsProperty(current.name, member, ctx)) {
          return OperandTyper.propertyOf(
            OperandTyper.enumShape(current.name, ctx),
            member,
            true,
            false,
          );
        }
        return OperandTyper.enumMember(current.name);
      case "register": {
        // The register symbol confirms the member exists; its type comes
        // from this file's view, which holds every member's C type
        const register = ctx.program.symbolByCName(current.name);
        const info =
          // ADR-072: only an instance has members to read; a type has none
          RegisterInstance.isInstance(register)
            ? register.members.get(member)
            : null;
        if (!info) return UNKNOWN;
        return OperandTyper.registerMemberOf(current.name, info, ctx);
      }
      case "foreignPath":
        return OperandTyper.foreignPathOf(
          current.owner,
          [...current.path, member],
          ctx,
        );
      case "value":
        return OperandTyper.fieldOf(current.t, member, ctx, onBitField);
      default:
        return UNKNOWN;
    }
  }

  /**
   * Whether `.member` on a value of type `t` reads an ADR-058/ADR-045
   * property rather than a field. A field named like a property is a field
   * -- ADR-058's `struct Packet { u32 length; }` is "perfectly fine", and a
   * chain that resolves as a whole is a member access -- so only a property
   * name the value's type declares no field of reads the property. The one
   * answer: the typer records it on the chain step, and 2.1's property rules
   * and render read the step (#1760 review: each decided by the name alone).
   */
  private static readsProperty(
    t: IOperandType,
    member: string,
    ctx: ITypingContext,
  ): boolean {
    return (
      PROPERTY_NAMES.has(member) && !OperandTyper.declaresField(t, member, ctx)
    );
  }

  /**
   * Whether a value's type declares the member: a struct's, bitmap's or
   * header's field, or a C++ class's member function, so `box.size()` calls
   * the class's `size` rather than reading ADR-045's property
   */
  private static declaresField(
    t: IOperandType,
    member: string,
    ctx: ITypingContext,
  ): boolean {
    if (t.dimensions.length > 0) return false;
    if (t.bitmapTypeName !== null) {
      return (
        ctx.symbols.bitmapFields.get(t.bitmapTypeName)?.has(member) ?? false
      );
    }
    if (t.typeName === null) return false;
    const struct = ctx.program.symbolByCName(t.typeName);
    if (struct?.kind === "struct") return struct.fields.has(member);
    if (RegisterInstance.isType(struct)) return struct.members.has(member);
    if (ctx.symbolTable.getCppMembers(t.typeName, member).length > 0) {
      return true;
    }
    return (
      HeaderReading.fieldIn(
        HeaderReading.of(t, t.typeName, OperandTyper.headerReader(ctx)),
        member,
      ) !== undefined
    );
  }

  /**
   * A length property's value, in the type `LengthProperty` gives it, if any:
   * none where its rule rejects the read, so E0867 is what 2.1 reports
   */
  private static propertyOf(
    t: IOperandType,
    member: string,
    namesType: boolean,
    onBitField: boolean,
  ): TChainValue {
    const type = LengthProperty.operandType(member, {
      namesType,
      isBitField: onBitField,
      category: t.category,
      isString: OperandTyper.isString(t),
      isArray: t.dimensions.length > 0,
    });
    return type === null
      ? UNKNOWN
      : { k: "value", registerMember: null, t: OperandTyper.primitive(type) };
  }

  /**
   * The type a struct's member holds, by the one rule a member read is typed
   * by: a field initializer's destination (#1754). Null for a member the
   * struct does not declare.
   */
  static memberTypeOf(
    structTypeName: string,
    member: string,
    ctx: ITypingContext,
  ): IOperandType | null {
    const value = OperandTyper.fieldOf(
      OperandTyper.plain(structTypeName),
      member,
      ctx,
      false,
    );
    return value.k === "value" ? value.t : null;
  }

  /** A field of a struct, a bitmap field, or a property */
  private static fieldOf(
    t: IOperandType,
    member: string,
    ctx: ITypingContext,
    onBitField: boolean,
  ): TChainValue {
    // ADR-058/ADR-045 properties: typed by their own rules, never as a member
    if (OperandTyper.readsProperty(t, member, ctx)) {
      return OperandTyper.propertyOf(t, member, false, onBitField);
    }
    if (t.typeName === null || t.dimensions.length > 0) {
      return UNKNOWN;
    }
    if (t.bitmapTypeName !== null) {
      return OperandTyper.bitmapFieldOf(t, t.bitmapTypeName, member, ctx);
    }
    const struct = ctx.program.symbolByCName(t.typeName);
    if (RegisterInstance.isType(struct)) {
      const info = struct.members.get(member);
      return info
        ? OperandTyper.registerMemberOf(t.typeName, info, ctx)
        : UNKNOWN;
    }
    if (struct?.kind === "struct") {
      const field = struct.fields.get(member);
      if (!field) return UNKNOWN;
      return {
        k: "value",
        registerMember: null,
        t: {
          ...OperandTyper.fromType(
            field.type,
            LengthProperty.fieldDimensions(field.type, field.dimensions ?? []),
            ctx,
          ),
          overflow: field.overflowBehavior,
          overflowBounds: field.overflowBounds,
          hasSideEffect: t.hasSideEffect,
          volatileAccess: t.volatileAccess,
        },
      };
    }
    return OperandTyper.foreignFieldOf(t, t.typeName, member, ctx);
  }

  /**
   * ADR-034 (#2251): a bit or bit range of the bitmap field `fieldStep` read,
   * as bits of its bitmap at the field's offset; null for a header bit-field
   * or any other subscript
   */
  private static fieldBitsOf(
    fieldStep: Omit<IChainStep, "enumField" | "beforeEnumField"> | undefined,
    subscript: TSubscriptKind | null,
    ctx: ITypingContext,
  ): IFieldBits | null {
    if (subscript !== "bit_range") return null;
    const bitmap = fieldStep?.before?.bitmapTypeName ?? null;
    const name = fieldStep?.member ?? null;
    if (bitmap === null || name === null) return null;
    const layout = ctx.symbols.bitmapFields.get(bitmap)?.get(name);
    if (layout === undefined) return null;
    return { storage: fieldStep?.before ?? null, offset: layout.offset };
  }

  /**
   * Whether `op` reads a bitmap field or a header bit-field of `current`
   * (ADR-058), and which kind it is; null otherwise. The one answer the chain
   * walk stores and the classifier reads.
   */
  private static bitFieldKind(
    current: TChainValue,
    op: TPostfixOpSyntax,
    ctx: ITypingContext,
  ): TBitFieldKind {
    // `g.mode` or `KBF.a`: a value's field, or a type's (#1975)
    if (op.kind !== "member") return null;
    if (current.k !== "value" && current.k !== "type") return null;
    const t = current.t;
    if (t.dimensions.length > 0) return null;
    if (t.bitmapTypeName !== null) {
      return (ctx.symbols.bitmapFields.get(t.bitmapTypeName)?.has(op.name) ??
        false)
        ? "bitmap"
        : null;
    }
    const field = HeaderReading.fieldIn(
      HeaderReading.of(
        t,
        t.typeName ?? t.cType,
        OperandTyper.headerReader(ctx),
      ),
      op.name,
    );
    return field?.info.bitWidth !== undefined ? "header" : null;
  }

  /**
   * A header struct's field, as `HeaderReading` reads `t`'s type (#2531).
   * Undefined for a field the struct does not declare.
   */
  private static headerFieldOf(
    t: IOperandType,
    typeName: string,
    member: string,
    ctx: ITypingContext,
  ):
    | {
        value: IOperandType | null;
        call: IOperandType | null | undefined;
        cType: string;
      }
    | undefined {
    const field = HeaderReading.fieldIn(
      HeaderReading.of(t, typeName, OperandTyper.headerReader(ctx)),
      member,
    );
    if (field === undefined) return undefined;
    return {
      value: ForeignTypeFacts.readField(field),
      call: ForeignTypeFacts.readCall(field),
      cType: field.info.type,
    };
  }

  /**
   * #2531: a type's name as the file being typed reads it, through 1.4's
   * reader for that file -- the reading a declaration there records
   */
  static headerReader(ctx: ITypingContext): THeaderTypeReader {
    return (name, knownForeign) =>
      ctx.program.headerReadingIn(ctx.sourceFile, name, knownForeign);
  }

  /**
   * #2531: a header's type by its C spelling, as this file's headers read it
   * through 1.4's reader -- one cnx's own types were asked about first, or
   * that only a header can name. Null for a name no header declares and C
   * does not spell: one this file sees as a cnx type, such as the enum a
   * register member is typed by (#1498 review: `headerOperand` types every
   * reading, so a reader told the name is foreign answered for `EMode`)
   */
  private static headerTypeNamed(
    cType: string,
    ctx: ITypingContext,
  ): IOperandType | null {
    const reading = OperandTyper.headerReader(ctx)(cType, false);
    return reading === null
      ? null
      : OperandTyper.headerOperand(cType, reading, []);
  }

  /**
   * A bitmap field: the enum it names (#2583), else a Boolean bit or an
   * unsigned run of bits
   */
  private static bitmapFieldOf(
    t: IOperandType,
    bitmapTypeName: string,
    member: string,
    ctx: ITypingContext,
  ): TChainValue {
    const field = ctx.symbols.bitmapFields.get(bitmapTypeName)?.get(member);
    if (!field) return UNKNOWN;
    const enumName = field.enumType;
    if (enumName !== null) {
      return {
        k: "value",
        registerMember: null,
        t: {
          ...OperandTyper.plain(enumName),
          category: "enum",
          enumTypeName: enumName,
          // The field's own width, which a subscript of the read is measured
          // against (E0856), as an integer field's is
          bitWidth: field.width,
          hasSideEffect: t.hasSideEffect,
          volatileAccess: t.volatileAccess,
        },
      };
    }
    const width = field.width;
    const typeName = width === 1 ? "bool" : OperandTyper.unsignedFor(width);
    return {
      k: "value",
      registerMember: null,
      t: {
        ...OperandTyper.plain(typeName),
        category: width === 1 ? "boolean" : "unsigned",
        bitWidth: width === 1 ? null : width,
        hasSideEffect: t.hasSideEffect,
        volatileAccess: t.volatileAccess,
      },
    };
  }

  /** A member of a header's struct or class */
  private static foreignFieldOf(
    t: IOperandType,
    typeName: string,
    member: string,
    ctx: ITypingContext,
  ): TChainValue {
    const field = OperandTyper.headerFieldOf(t, typeName, member, ctx);
    // A C struct's function-pointer field, `ops.get()` (#1668 review: its
    // call's result was untyped)
    if (field?.call !== undefined) {
      return { k: "foreignFunction", cType: field.cType, result: field.call };
    }
    const foreign = field?.value ?? null;
    if (foreign) {
      return {
        k: "value",
        registerMember: null,
        // A read of the field has the struct's side effect, or its own: a
        // volatile field is one (#1760 review: the struct's replaced it)
        t: {
          ...foreign,
          hasSideEffect: t.hasSideEffect || foreign.hasSideEffect,
          volatileAccess: t.volatileAccess || foreign.volatileAccess,
        },
      };
    }
    // A field whose type cnx does not read, `char *p`: a value still, so
    // a length property of it is one, and E0867's to reject (#1975)
    if (field !== undefined) {
      return {
        k: "value",
        registerMember: null,
        t: {
          ...OperandTyper.plain(null),
          cType: field.cType,
          hasSideEffect: t.hasSideEffect,
          volatileAccess: t.volatileAccess,
          form: { kind: "foreign", indeterminate: false },
        },
      };
    }
    // A C++ class's member function, `dev.read()`: named `Dev::read`, as a
    // static member's call already is, so the call that follows
    // resolves it (#1668 review: an instance method's result was untyped)
    return t.form.kind === "foreign" || t.form.kind === "declared"
      ? { k: "foreignPath", owner: typeName, path: [member] }
      : UNKNOWN;
  }

  /**
   * A path into a C++ namespace or class, `NS.nf`: a variable the path names
   * is typed where it is reached, so a member after it resolves too
   * (`NS.nps.pf`); anything else stays a path, for a call to resolve
   * (#1668 review: a namespace variable was typed only when called).
   */
  private static foreignPathOf(
    owner: string | undefined,
    path: readonly string[],
    ctx: ITypingContext,
  ): TChainValue {
    const named = ForeignTypeFacts.cppPath(ctx.symbolTable, owner, path)[0];
    const t =
      named === undefined
        ? null
        : ForeignTypeFacts.variableOperand(
            named.name,
            ctx.symbolTable,
            OperandTyper.target(ctx),
          );
    return t
      ? { k: "value", registerMember: null, t }
      : { k: "foreignPath", owner, path };
  }

  /**
   * The stored name of what a foreign path names: a bare name written at file
   * scope is its own C name; any longer path is found member by member and
   * never spelled (#2116). Null when no header declares it.
   */
  private static foreignPathName(
    current: Extract<TChainValue, { k: "foreignPath" }>,
    ctx: ITypingContext,
  ): string | null {
    if (current.owner === undefined && current.path.length === 1) {
      return current.path[0];
    }
    return (
      ForeignTypeFacts.cppPath(ctx.symbolTable, current.owner, current.path)[0]
        ?.name ?? null
    );
  }

  /** What the classifier is told about a subscripted value; null if unknown */
  private static subscriptedShape(t: IOperandType | null): {
    isArray: boolean;
    isString: boolean;
    category: IOperandType["category"];
    bitWidth: number | null;
    bitmapTypeName: string | null;
    hasBits: boolean;
    pointerOrStruct: TPointerOrStruct | null;
    cSubscript: boolean;
  } | null {
    if (t === null) return null;
    const hasBits = OperandTyper.hasWritableBits(t);
    return {
      isArray: t.dimensions.length > 0,
      isString: OperandTyper.isString(t),
      category: t.category,
      bitWidth: t.bitWidth,
      bitmapTypeName: t.bitmapTypeName,
      hasBits,
      pointerOrStruct: OperandTyper.pointerOrStruct(t),
      cSubscript:
        !hasBits && t.dimensions.length === 0 && OperandTyper.cSubscriptForm(t),
    };
  }

  /**
   * Whether C or C++ says what a subscript of `t` reads, and not cnx: a value
   * that is no array and has no bits cnx can see, and is a header's own, or
   * of a header's type cnx does not read (#2497), or a C pointer an array holds
   * (#2498: `rows[1][i]` was a bit of the pointer), or a C++ class's, whose
   * `operator[]` it is (`address[1]` was a bit of what the class converts to).
   *
   * ADR-024's "a subscript into a scalar is a bit index" is about values whose
   * bits cnx can see, so a header's integer (S25) or float (#1760 review) is
   * bit-indexed as a cnx one is (ADR-007). An array's element that is none of
   * these may be an integer a macro names (`typedef VENDOR_INT count_t`), so
   * its subscript stays a bit index.
   */
  static takesCSubscript(t: IOperandType | null): boolean {
    if (t === null || t.dimensions.length > 0) return false;
    if (OperandTyper.hasWritableBits(t)) return false;
    return OperandTyper.cSubscriptForm(t);
  }

  /** A value C or C++ itself subscripts, given it has no cnx bits */
  private static cSubscriptForm(t: IOperandType): boolean {
    return (
      t.form.kind === "foreign" ||
      t.unreadHeaderType === true ||
      t.cPointer === true ||
      t.cppClass === true
    );
  }

  private static subscriptOf(
    current: TChainValue,
    op: Extract<TPostfixOpSyntax, { kind: "subscript" }>,
    ctx: ITypingContext,
    bitField: TBitFieldKind,
  ): {
    next: TChainValue;
    subscript: TSubscriptKind | null;
    subscriptRejection: TSubscriptRejection | null;
  } {
    const indices = [op.start, op.length];
    const length = SubscriptWidth.of(op.length, ctx);
    const t = current.k === "value" ? current.t : null;
    const decision = SubscriptClassifier.classify({
      typeInfo: OperandTyper.subscriptedShape(t),
      length,
      isRegisterAccess:
        current.k === "value" && current.registerMember !== null,
      isBitField: bitField !== null,
      isBitmapField: bitField === "bitmap",
    });
    const { kind: subscript, rejection: subscriptRejection } = decision;
    if (t === null) {
      return { next: UNKNOWN, subscript, subscriptRejection };
    }
    // An element read whose index calls, or reads a volatile, has that side
    // effect too: `arr[nextIndex()]` is not a pure read
    const keep = {
      hasSideEffect:
        t.hasSideEffect ||
        indices.some((index) => OperandTyper.hasSideEffect(index, ctx)),
    };

    switch (subscript) {
      case "array_element": {
        if (t.dimensions.length > 0) {
          return {
            subscript,
            subscriptRejection,
            next: {
              k: "value",
              registerMember: null,
              t: {
                ...t,
                // ADR-044: an element is declared by its array (#1887)
                dimensions: t.dimensions.slice(1),
                binding: null,
                form: DECLARED,
                ...keep,
              },
            },
          };
        }
        // Only a string's element is a character (#1760 review). A header
        // value with no dimensions -- a C++ `operator[]` result, a `T*`
        // field -- is one the typer cannot see into, not a `char`
        if (!OperandTyper.isString(t)) {
          return { subscript, subscriptRejection, next: UNKNOWN };
        }
        return {
          subscript,
          subscriptRejection,
          next: {
            k: "value",
            registerMember: null,
            t: {
              ...OperandTyper.plain("char"),
              category: "character",
              bitWidth: 8,
              ...keep,
            },
          },
        };
      }
      case "array_slice":
        return {
          subscript,
          subscriptRejection,
          next: {
            k: "value",
            registerMember: null,
            t: {
              ...t,
              overflow: null,
              overflowBounds: null,
              binding: null,
              ...keep,
            },
          },
        };
      case "bit_range": {
        // ADR-007 §1: one bit is a bool, as a 1-bit field is (ADR-034); more
        // bits are the unsigned type that holds them
        const width = length;
        if (width === 1) {
          return {
            subscript,
            subscriptRejection,
            next: {
              k: "value",
              registerMember: null,
              t: {
                ...OperandTyper.plain("bool"),
                category: "boolean",
                form: { kind: "bitRange", width },
                ...keep,
              },
            },
          };
        }
        const typeName =
          width === null ? null : OperandTyper.unsignedFor(width);
        return {
          subscript,
          subscriptRejection,
          next: {
            k: "value",
            registerMember: null,
            t: {
              ...OperandTyper.plain(typeName),
              category: "unsigned",
              bitWidth: OperandTyper.widthOf(typeName),
              form: { kind: "bitRange", width },
              ...keep,
            },
          },
        };
      }
      case "not_indexable":
        return { subscript, subscriptRejection, next: UNKNOWN };
    }
  }

  /** The C name of the function a call on `current` calls */
  private static calleeOf(
    current: TChainValue,
    ctx: ITypingContext,
  ): string | null {
    if (current.k === "function") return current.cName;
    if (current.k === "foreignPath") {
      return OperandTyper.foreignPathName(current, ctx);
    }
    return null;
  }

  /**
   * What calling a value of a C function-pointer type gives (#1498: `g()`
   * on a `getter_t g` was untyped): as a typedef's reading records it, the
   * one its declaring file reads (#2531), or else as this file's headers
   * read the type, an element of a header's array of function pointers
   * among them. Null for any other value.
   */
  private static resultOfCallingFunctionPointer(
    current: TChainValue,
    ctx: ITypingContext,
  ): IOperandType | null {
    if (current.k !== "value" || current.t.dimensions.length > 0) return null;
    if (current.t.functionPointer !== true) return null;
    const call = current.t.header?.call ?? null;
    if (call !== null) return ForeignTypeFacts.readOperand(call, []);
    return current.t.typeName === null
      ? null
      : ForeignTypeFacts.callResult(
          current.t.typeName,
          ctx.symbolTable,
          OperandTyper.target(ctx),
        );
  }

  private static callOf(
    current: TChainValue,
    ctx: ITypingContext,
  ): TChainValue {
    const call: TOperandForm = { kind: "call" };
    if (current.k === "function") {
      return {
        k: "value",
        registerMember: null,
        t: {
          ...OperandTyper.fromType(current.returnType, [], ctx),
          overflow: current.returnOverflow,
          overflowBounds: current.returnOverflowBounds,
          hasSideEffect: true,
          form: call,
        },
      };
    }
    const pointed = OperandTyper.resultOfCallingFunctionPointer(current, ctx);
    if (pointed !== null) {
      return {
        k: "value",
        registerMember: null,
        t: {
          ...pointed,
          hasSideEffect: true,
          volatileAccess: false,
          form: call,
        },
      };
    }
    if (current.k === "value" && current.t.callbackTypeName !== null) {
      // An ADR-029 callback: 1.4 settled its type as the function defining it
      const definer = ctx.program.symbolByCName(current.t.callbackTypeName);
      if (definer?.kind === "function") {
        return {
          k: "value",
          registerMember: null,
          t: {
            ...OperandTyper.fromType(definer.returnType, [], ctx),
            overflow: definer.returnOverflowBehavior,
            overflowBounds: definer.returnOverflowBounds,
            hasSideEffect: true,
            form: call,
          },
        };
      }
    }
    if (current.k === "foreignFunction") {
      return current.result
        ? {
            k: "value",
            registerMember: null,
            t: {
              ...current.result,
              hasSideEffect: true,
              volatileAccess: false,
              form: call,
            },
          }
        : UNKNOWN;
    }
    if (current.k === "foreignPath") {
      const name = OperandTyper.foreignPathName(current, ctx);
      const t =
        (name === null
          ? null
          : ForeignTypeFacts.callOperand(
              name,
              ctx.symbolTable,
              OperandTyper.target(ctx),
            )) ?? OperandTyper.builtinCallResult(current);
      return t ? { k: "value", registerMember: null, t } : UNKNOWN;
    }
    return UNKNOWN;
  }

  /**
   * #1498: an ADR-051 built-in's result, `safe_div(q, a, b, 0)`: whether the
   * divisor was zero, a bool. Null for a call of any other name no header
   * declares.
   */
  private static builtinCallResult(
    current: Extract<TChainValue, { k: "foreignPath" }>,
  ): IOperandType | null {
    const named =
      current.owner === undefined && current.path.length === 1
        ? current.path[0]
        : null;
    return named !== null && SafeDivisionName.isName(named)
      ? {
          ...OperandTyper.plain("bool"),
          category: "boolean",
          hasSideEffect: true,
          form: { kind: "call" },
        }
      : null;
  }

  // --------------------------------------------------------------------------
  // Small facts
  // --------------------------------------------------------------------------

  private static unsignedFor(width: number): string | null {
    const held = HoldingWidth.of(width);
    return held === null ? null : `u${held}`;
  }

  static widthOf(typeName: string | null): number | null {
    return typeName !== null && TypeCheckUtils.isInteger(typeName)
      ? TYPE_WIDTH[typeName]
      : null;
  }

  static booleanValue(hasSideEffect: boolean): IOperandType {
    return {
      ...OperandTyper.plain("bool"),
      category: "boolean",
      hasSideEffect,
      form: { kind: "boolean" },
    };
  }

  /** A value of a primitive type, as a declaration of it types one */
  private static primitive(typeName: string): IOperandType {
    return {
      ...OperandTyper.plain(typeName),
      category: OperandTyper.categoryOf(typeName),
      bitWidth: OperandTyper.widthOf(typeName),
    };
  }

  /** An operand with a type name and nothing else settled */
  static plain(typeName: string | null): IOperandType {
    return BareOperand.of(typeName, DECLARED);
  }

  /** The run's target description, or null while 1.4 has not resolved it */
  static target(ctx: ITypingContext): ITargetDescription | null {
    return ResolvedTarget.of(ctx.program.target());
  }
}

export default OperandTyper;
