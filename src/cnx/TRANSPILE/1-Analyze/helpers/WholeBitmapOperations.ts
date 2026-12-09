import type IAssignmentSyntax from "../../../types/syntax/IAssignmentSyntax";
import type IProgramSyntax from "../../../types/syntax/IProgramSyntax";
import type TExpression from "../../../types/syntax/TExpression";
import type IOperandType from "../../../types/IOperandType";
import type IValuePositions from "../../../types/IValuePositions";
import type IWholeBitmapOperations from "../../../types/IWholeBitmapOperations";
import type TValueDestination from "../../../utils/types/TValueDestination";
import WHOLE_BITMAP_BINARY_ROLES from "../../../utils/constants/WHOLE_BITMAP_BINARY_ROLES";
import ExpressionChildren from "../../../utils/ExpressionChildren";
import OperandTyper from "../../../utils/OperandTyper";
import ProgramAccesses from "../../../utils/ProgramAccesses";
import StatementNodes from "../../../utils/StatementNodes";
import TypeText from "../../../utils/TypeText";
import VariableDeclarations from "../../../utils/VariableDeclarations";
import WholeBitmapOperation from "../../../utils/WholeBitmapOperation";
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
class WholeBitmapOperationWalk {
  readonly operations = new Map<TExpression, string>();
  readonly compounds = new Map<IAssignmentSyntax, string>();
  private readonly visited = new Set<TExpression>();

  constructor(
    private readonly positions: IValuePositions,
    private readonly context: IAnalysisContext,
  ) {}

  /** `<-` writes the value to the target; a compound is the target's operation */
  assignment(site: IAssignmentSyntax): void {
    const destination = this.destinationOfType(
      OperandTyper.typeOfTarget(site.target, this.context),
    );
    const operator = WholeBitmapOperation.ofCompound(site.operator);
    if (operator === null) {
      if (site.operator === "<-") this.walk(site.value, destination);
      return;
    }
    const bitmap = WholeBitmapOperation.bitmapAt(destination, [], () => null);
    if (bitmap !== null) this.compounds.set(site, bitmap);
    this.walk(
      site.value,
      WholeBitmapOperation.isCountOperand(operator)
        ? null
        : this.operandDestination(bitmap, destination),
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
    if (bitmap !== null) this.operations.set(expr, bitmap);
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
        OperandTyper.typeOfWritten(declaration.type, context, declaration.span),
      );
    }
    for (const site of ProgramAccesses.writes(program)) walk.assignment(site);
    for (const { declaration } of program.members) {
      if (declaration.kind !== "function") continue;
      const returned = OperandTyper.typeOfWritten(
        declaration.returnType,
        context,
        declaration.span,
      );
      for (const statement of StatementNodes.in(declaration)) {
        if (statement.kind === "return" && statement.value) {
          walk.typed(statement.value, returned);
        }
      }
    }
    // Source order puts an expression before those nested in it, so each
    // left is a value no place gives a type: a condition, a statement's
    // expression, a dimension
    for (const expr of ProgramAccesses.expressions(program)) {
      walk.unplaced(expr);
    }
    return { operations: walk.operations, compounds: walk.compounds };
  }
}

export default WholeBitmapOperations;
