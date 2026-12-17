import ExpressionShape from "./ExpressionShape";
import invariant from "./invariant";
import OperandTyper from "./OperandTyper";
import type ITypingContext from "../types/ITypingContext";
import type ISourcePosition from "./types/ISourcePosition";
import type TExpression from "../types/syntax/TExpression";
import type TPostfixOpSyntax from "../types/syntax/TPostfixOpSyntax";

/**
 * An assignment target in the grammar's terms (#1932): `assignmentTarget` is
 * `(this | global) '.' IDENTIFIER ops` or `IDENTIFIER ops`, and its lowered
 * form folds the root's first member into the ops. This splits it back out,
 * reading the chain head from `ExpressionShape.headOf` -- the one decision.
 */
interface IAssignmentTargetParts {
  readonly root: "this" | "global" | null;
  /** The written name: the head, or the root's first member */
  readonly identifier: string | null;
  /** The `postfixTargetOp`s after `identifier` */
  readonly ops: readonly TPostfixOpSyntax[];
  /** The op applied to the root (`IChainHead.rootOp`), or null */
  readonly rootOp: TPostfixOpSyntax | null;
  readonly position: ISourcePosition;
}

class AssignmentTarget {
  /**
   * Whether an index in the written target calls a function or reads a
   * volatile (#1887): 2.2 reaches such a target once, through a temporary,
   * when the write reads it as well, and ADR-068 keeps a compound write to
   * one out of a `for` header (E0715)
   */
  static indexHasSideEffect(target: TExpression, ctx: ITypingContext): boolean {
    return AssignmentTarget.parts(target).ops.some(
      (op) =>
        op.kind === "subscript" &&
        (OperandTyper.hasSideEffect(op.start, ctx) ||
          OperandTyper.hasSideEffect(op.length, ctx)),
    );
  }

  static parts(target: TExpression): IAssignmentTargetParts {
    const position = { line: target.span.line, column: target.span.column };
    invariant(
      target.kind === "identifier" ||
        target.kind === "missing" ||
        target.kind === "postfix",
      `an assignment target lowers to an identifier or a postfix chain, not ${target.kind}`,
    );
    const head = ExpressionShape.headOf(target);
    if (target.kind === "postfix") {
      invariant(
        head.root === null || head.identifier !== null,
        `a rooted assignment target names a member first: '${target.written}'`,
      );
      invariant(
        head.root !== null || head.identifier !== null,
        `an assignment target without a root starts with a name: '${target.written}'`,
      );
    }
    return {
      root: head.root,
      identifier: head.identifier?.name ?? null,
      ops: head.ops.slice(head.opsConsumed),
      rootOp: head.rootOp,
      position,
    };
  }
}

export default AssignmentTarget;
