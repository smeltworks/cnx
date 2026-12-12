import BinaryOperator from "../../../utils/BinaryOperator";
import ValuePositions from "./ValuePositions";
import type IAssignmentSyntax from "../../../types/syntax/IAssignmentSyntax";
import type IProgramSyntax from "../../../types/syntax/IProgramSyntax";
import type TExpression from "../../../types/syntax/TExpression";
import type IComputedOperation from "../../../types/IComputedOperation";
import type IOperandType from "../../../types/IOperandType";
import type IValuePositions from "../../../types/IValuePositions";
import type IWholeBitmapOperations from "../../../types/IWholeBitmapOperations";
import type IOperandWidth from "../../../utils/types/IOperandWidth";
import type TValueDestination from "../../../utils/types/TValueDestination";
import WHOLE_BITMAP_BINARY_ROLES from "../../../utils/constants/WHOLE_BITMAP_BINARY_ROLES";
import ExpressionChildren from "../../../utils/ExpressionChildren";
import ExpressionShape from "../../../utils/ExpressionShape";
import LiteralUtils from "../../../utils/LiteralUtils";
import OperandTyper from "../../../utils/OperandTyper";
import ProgramAccesses from "../../../utils/ProgramAccesses";
import StatementNodes from "../../../utils/StatementNodes";
import TypeText from "../../../utils/TypeText";
import VariableDeclarations from "../../../utils/VariableDeclarations";
import WholeBitmapOperation from "../../../utils/WholeBitmapOperation";
import ConstantEvaluator from "../../../utils/ConstantEvaluator";
import invariant from "../../../utils/invariant";
import ShiftedWidth from "./ShiftedWidth";
import type IAnalysisContext from "../types/IAnalysisContext";

const OTHER: TValueDestination = { kind: "other" };

/**
 * One walk of a file, from each place a value goes, deciding each
 * operation by where its result goes (`WholeBitmapOperation.bitmapAt`). A
 * destination passes down through parentheses, a conditional's arms and
 * the operands of an operation, which C computes in one type; a cast's
 * operand goes to its type; a comparison's operands, a condition, a shift's
 * amount and an index go to no place. An operation that is not a bitmap's computes its operands as
 * C converts them, so they go to a place of another type.
 */
/**
 * The width of an integer operand whose width cnx cannot settle: the widest
 * a whole-bitmap operation is computed in (derived)
 */
const UNKNOWN_INTEGER_BITS = 64;

class WholeBitmapOperationWalk {
  readonly operations = new Map<TExpression, string>();
  readonly compounds = new Map<IAssignmentSyntax, string>();
  /**
   * Each operation and compound, its operands in source order, null for
   * one that is no value of it, and how many are values: decided once the
   * walk has found every operation, since an operand may be one
   */
  private readonly operandsOf = new Map<
    TExpression | IAssignmentSyntax,
    {
      readonly bitmap: string;
      readonly operands: ReadonlyArray<TExpression | null>;
      readonly values: number;
      /** The operation's expression; null for a compound, whose left is its target */
      readonly expression: TExpression | null;
    }
  >();
  private readonly visited = new Set<TExpression>();

  constructor(
    private readonly positions: IValuePositions,
    private readonly context: IAnalysisContext,
  ) {}

  /** `<-` writes the value to the target; a compound is the target's operation */
  assignment(site: IAssignmentSyntax): void {
    const destination = this.destinationOfType(
      ValuePositions.assignedTo(this.positions.sites, site),
    );
    const operator = WholeBitmapOperation.ofCompound(site.operator);
    if (operator === null) {
      if (site.operator === "<-") this.walk(site.value, destination);
      return;
    }
    const bitmap = WholeBitmapOperation.bitmapAt(destination, [], () => null);
    const counted = WholeBitmapOperation.isCountOperand(operator);
    if (bitmap !== null) {
      this.compounds.set(site, bitmap);
      this.operandsOf.set(site, {
        bitmap,
        operands: [site.target, counted ? null : site.value],
        values: counted ? 1 : 2,
        expression: null,
      });
    }
    this.walk(
      site.value,
      counted ? null : this.operandDestination(bitmap, destination),
    );
  }

  /** A value whose place is a type: a declaration's, or a return's */
  typed(value: TExpression, type: IOperandType | null): void {
    this.walk(value, this.destinationOfType(type));
  }

  /** A value no place gives a type */
  unplaced(value: TExpression): void {
    this.walk(value, null);
  }

  private walk(expr: TExpression, destination: TValueDestination): void {
    if (this.visited.has(expr)) return;
    this.visited.add(expr);
    switch (expr.kind) {
      case "parenthesized":
        this.walk(expr.expression, destination);
        return;
      case "ternary":
        this.walk(expr.condition, null);
        this.walk(expr.whenTrue, destination);
        this.walk(expr.whenFalse, destination);
        return;
      case "binary":
      case "unary":
        this.operation(expr, destination);
        return;
      case "cast":
        this.walk(
          expr.operand,
          this.destinationOfType(OperandTyper.typeOf(expr, this.context)),
        );
        return;
      case "postfix":
        this.walk(expr.primary, OTHER);
        for (const op of expr.ops) {
          if (op.kind !== "call") continue;
          for (const argument of op.arguments) {
            this.walk(argument, this.destinationAt(argument));
          }
        }
        break;
      case "structInitializer":
        for (const field of expr.fields) {
          this.walk(field.value, this.destinationAt(field.value));
        }
        return;
      case "arrayInitializer":
        for (const element of ExpressionChildren.of(expr)) {
          this.walk(element, destination);
        }
        return;
      default:
        break;
    }
    for (const child of ExpressionChildren.of(expr)) this.walk(child, null);
  }

  /**
   * A binary level or a prefix operation: a whole-bitmap one is recorded
   * with its bitmap, and its value operands go where it does. A
   * comparison's operands go to no place; any other operator's to a place
   * of their own type.
   */
  private operation(
    expr: Extract<TExpression, { kind: "binary" | "unary" }>,
    destination: TValueDestination,
  ): void {
    const values = WholeBitmapOperation.valueOperands(expr);
    const children = ExpressionChildren.of(expr);
    if (values === null) {
      const comparison =
        expr.kind === "binary" &&
        WHOLE_BITMAP_BINARY_ROLES[expr.operators[0]] === "comparison";
      for (const child of children) {
        this.walk(child, comparison ? null : OTHER);
      }
      return;
    }
    const bitmap = WholeBitmapOperation.bitmapAt(
      destination,
      values,
      (operand) => WholeBitmapOperation.bitmapOf(operand, this.leafBitmap),
    );
    if (bitmap !== null) {
      this.operations.set(expr, bitmap);
      const operands = expr.kind === "unary" ? [expr.operand] : expr.operands;
      this.operandsOf.set(expr, {
        bitmap,
        operands: operands.map((operand) =>
          values.includes(operand) ? operand : null,
        ),
        values: values.length,
        expression: expr,
      });
    }
    const operandDestination = this.operandDestination(bitmap, destination);
    for (const child of children) {
      this.walk(child, values.includes(child) ? operandDestination : null);
    }
  }

  /**
   * Where an operation's value operands go: the operation's bitmap, or
   * where the operation goes when it is no bitmap's, a place of another
   * type when that is no place
   */
  private operandDestination(
    bitmap: string | null,
    destination: TValueDestination,
  ): TValueDestination {
    if (bitmap !== null) return { kind: "bitmap", bitmap };
    return destination ?? OTHER;
  }

  /**
   * The type each operation and compound the walk found is computed in
   * (`WholeBitmapOperation.computedOf`); a compound's target is a value of
   * its bitmap
   */
  computed(): ReadonlyMap<TExpression | IAssignmentSyntax, IComputedOperation> {
    const computed = new Map<
      TExpression | IAssignmentSyntax,
      IComputedOperation
    >();
    for (const [operation, entry] of this.operandsOf) {
      const { bitmap, operands, values, expression } = entry;
      const widths = operands.map((operand, index) => {
        if (operand === null) return null;
        if (expression === null && index === 0) {
          return WholeBitmapOperation.unsignedWidth(this.bitmapBits(bitmap));
        }
        return this.operandWidth(operand);
      });
      computed.set(
        operation,
        WholeBitmapOperation.computedOf(
          this.bitmapBits(bitmap),
          widths,
          values,
          expression === null ? [] : this.shiftWidthsOf(expression),
        ),
      );
    }
    return computed;
  }

  /**
   * Per operator, the width a shift's constant amount must stay below: the
   * left operand's own, as E0873 judges it, or the width of a value cnx
   * knows (`valueBits`), for a shift of the level's first operand. Null -- the
   * bitmap's width -- for any other operator, a left operand that is a
   * whole-bitmap operation, and every later link, whose left is the link
   * before it reduced to the bitmap's width; a compound's target is the
   * bitmap.
   */
  private shiftWidthsOf(operation: TExpression): Array<number | null> {
    if (operation.kind !== "binary") return [];
    const shifted = operation.operands[0];
    const nested = this.operations.has(
      ExpressionShape.unparenthesized(shifted),
    );
    const type = OperandTyper.typeOf(shifted, this.context);
    // E0873 judges no width of an unsuffixed literal or a macro, whose
    // overflow is E0910's; 2.1 converts it at the width of its value
    const width = ShiftedWidth.of(type) ?? this.valueBits(shifted);
    return operation.operators.map((operator, link) =>
      link === 0 && !nested && BinaryOperator.isShift(operator) ? width : null,
    );
  }

  private bitmapBits(bitmap: string): number {
    const bits = this.context.symbols.bitmapBitWidth.get(bitmap);
    invariant(bits !== undefined, `1.3 collected the width of '${bitmap}'`);
    return bits;
  }

  /**
   * What 2.1 knows of the width of a whole-bitmap operation's value
   * operand (`IOperandWidth`): a bitmap's width, that of the bitmap a
   * whole-bitmap operation is computed at, an integer type's, a known
   * value's (`knownValue`), or the wider of a conditional's arms. An
   * operand whose type or width cnx cannot settle and which is not known to
   * be a float -- a C macro cnx cannot read, a header's integer of a width
   * the target decides -- is an integer of unknown width: 64 bits, so the
   * operation is computed in `uint64_t`, to which C converts any integer
   * type exactly in its low bits (derived). A float has no integer width:
   * it is not converted; nor is a conditional with a float arm.
   */
  private operandWidth(operand: TExpression): IOperandWidth {
    const inner = ExpressionShape.unparenthesized(operand);
    const operation = this.operations.get(inner);
    if (operation !== undefined) {
      return WholeBitmapOperation.unsignedWidth(this.bitmapBits(operation));
    }
    if (inner.kind === "ternary") {
      const whenTrue = this.operandWidth(inner.whenTrue);
      const whenFalse = this.operandWidth(inner.whenFalse);
      return {
        bits: WholeBitmapOperationWalk.wider(whenTrue.bits, whenFalse.bits),
        unsignedBits: WholeBitmapOperationWalk.wider(
          whenTrue.unsignedBits,
          whenFalse.unsignedBits,
        ),
      };
    }
    const type = OperandTyper.typeOf(operand, this.context);
    if (type?.bitmapTypeName != null) {
      return WholeBitmapOperation.unsignedWidth(
        this.bitmapBits(type.bitmapTypeName),
      );
    }
    // The typer gives a width to an integer type only
    if (type?.bitWidth != null) {
      return {
        bits: type.bitWidth,
        unsignedBits: type.category === "unsigned" ? type.bitWidth : null,
      };
    }
    const known = this.knownValue(operand);
    if (known !== null) return WholeBitmapOperation.knownValueWidth(known);
    return {
      bits: type?.category === "floating" ? null : UNKNOWN_INTEGER_BITS,
      unsignedBits: null,
    };
  }

  /** The wider of two widths, null when either is not known */
  private static wider(
    left: number | null,
    right: number | null,
  ): number | null {
    return left === null || right === null ? null : Math.max(left, right);
  }

  /**
   * The width a known value is computed at, from that value, as a literal
   * is typed (`WholeBitmapOperation.literalBits`): 32 bits from -2^31 to
   * 2^32 - 1, 64 past that. Null for a value cnx does not know.
   */
  private valueBits(operand: TExpression): number | null {
    const value = this.knownValue(operand);
    return value === null ? null : WholeBitmapOperation.literalBits(value);
  }

  /**
   * The value of an operand cnx knows: an integer literal, an enum member,
   * a length property, or an integer C macro whose value cnx reads
   * (derived). Null for a value cnx does not know -- a macro it cannot
   * read. The evaluator knows no float or character value, and a Boolean is
   * no operand of a whole-bitmap operation (E0807).
   */
  private knownValue(operand: TExpression): number | null {
    // The evaluator reads an integer header macro's value as it reads a
    // literal's (ADR-024)
    const folded = OperandTyper.constantResultOf(operand, this.context);
    return (
      (folded.kind === "value"
        ? ConstantEvaluator.toNumber(folded.value)
        : undefined) ?? WholeBitmapOperationWalk.integerLiteralOf(operand)
    );
  }

  /** An integer literal's value, `-` before it included; null for any other operand */
  private static integerLiteralOf(operand: TExpression): number | null {
    const inner = ExpressionShape.unparenthesized(operand);
    if (inner.kind === "unary" && inner.operator === "-") {
      const value = WholeBitmapOperationWalk.integerLiteralOf(inner.operand);
      return value === null ? null : -value;
    }
    return inner.kind === "literal"
      ? LiteralUtils.integerValue(inner.text)
      : null;
  }

  /** The bitmap a value is of, as the operand typer types it; null for none */
  private readonly leafBitmap = (leaf: TExpression): string | null =>
    OperandTyper.typeOf(leaf, this.context)?.bitmapTypeName ?? null;

  private destinationOfType(type: IOperandType | null): TValueDestination {
    const bitmap = type?.bitmapTypeName ?? null;
    return bitmap === null ? OTHER : { kind: "bitmap", bitmap };
  }

  /**
   * A call argument's or a struct literal's field's place, as
   * `ValuePositions` names it; no place when it names no type
   */
  private destinationAt(value: TExpression): TValueDestination {
    const typeText = this.positions.positions.get(value)?.typeText ?? null;
    if (typeText === null) return null;
    const name = TypeText.withoutDimensions(typeText);
    return this.context.symbols.bitmapFields.has(name)
      ? { kind: "bitmap", bitmap: name }
      : OTHER;
  }
}

/**
 * ADR-034: which operations of a file are whole-bitmap operations, decided
 * once by where each result goes (`WholeBitmapOperation.bitmapAt`)
 */
class WholeBitmapOperations {
  static of(
    program: IProgramSyntax,
    positions: IValuePositions,
    context: IAnalysisContext,
  ): IWholeBitmapOperations {
    const walk = new WholeBitmapOperationWalk(positions, context);
    for (const { declaration } of VariableDeclarations.in(program)) {
      if (declaration.initializer === null) continue;
      walk.typed(
        declaration.initializer,
        ValuePositions.destinationOf(positions.sites, declaration.initializer),
      );
    }
    for (const site of ProgramAccesses.writes(program)) walk.assignment(site);
    for (const { declaration } of program.members) {
      if (declaration.kind !== "function") continue;
      for (const statement of StatementNodes.in(declaration)) {
        if (statement.kind === "return" && statement.value) {
          walk.typed(
            statement.value,
            ValuePositions.destinationOf(positions.sites, statement.value),
          );
        }
      }
    }
    // Source order puts an expression before those nested in it, so each
    // left is a value no place gives a type: a condition, a statement's
    // expression, a dimension
    for (const expr of ProgramAccesses.expressions(program)) {
      walk.unplaced(expr);
    }
    return {
      operations: walk.operations,
      compounds: walk.compounds,
      computed: walk.computed(),
    };
  }
}

export default WholeBitmapOperations;
