import CompoundOperator from "../../../utils/CompoundOperator";
import DeclarationParts from "../../../utils/DeclarationParts";
import Evaluated from "../../../utils/Evaluated";
import ExpressionNodes from "../../../utils/ExpressionNodes";
import OperandTyper from "../../../utils/OperandTyper";
import OverflowBehaviorUtils from "../../../utils/OverflowBehaviorUtils";
import SafeDivision from "../../../utils/SafeDivision";
import StatementNodes from "../../../utils/StatementNodes";
import type IEvaluation from "../../../types/IEvaluation";
import type IEvaluations from "../../../types/IEvaluations";
import type ITypingContext from "../../../types/ITypingContext";
import type IValuePositions from "../../../types/IValuePositions";
import type IValueSite from "../../../types/IValueSite";
import type TEvaluationOrigin from "../../../types/TEvaluationOrigin";
import type IAssignmentSyntax from "../../../types/syntax/IAssignmentSyntax";
import type IProgramSyntax from "../../../types/syntax/IProgramSyntax";
import type TExpression from "../../../types/syntax/TExpression";
import type TExpressionOf from "../../../types/syntax/TExpressionOf";

/**
 * #1754: the one decider of the type each operation runs at (ADR-024's order
 * of operations) and of what it does on overflow (ADR-044), for every
 * operator node, compound assignment and safe division in one file. 2.1
 * decides them once, straight after the walk that places every value, and
 * every later reader -- 2.1's checks, 2.2's helpers, 2.3 -- reads them.
 */
class Evaluations {
  static of(
    program: IProgramSyntax,
    positions: IValuePositions,
    context: ITypingContext,
  ): IEvaluations {
    const of = new Map<TExpression, IEvaluation>();
    // An operation's leaves are typed with the operations already decided:
    // each node's after the nodes inside it, so reading one not yet decided
    // throws rather than deciding it a second way
    const typing: ITypingContext = {
      ...context,
      evaluations: { of, compounds: new Map(), divisions: new Map() },
    };
    const nodes = Evaluations.nodesInsideOut(program);
    for (const node of nodes) {
      if (Evaluated.isOperation(node)) {
        of.set(node, Evaluations.operation(node, positions, typing));
      }
    }
    const compounds = new Map<IAssignmentSyntax, IEvaluation>();
    for (const member of program.members) {
      for (const site of StatementNodes.assignments(member.declaration)) {
        if (site.operator === "<-") continue;
        compounds.set(site, Evaluations.compound(site, positions, typing));
      }
    }
    const divisions = new Map<TExpression, IEvaluation>();
    for (const node of nodes) {
      const call = SafeDivision.callOf(node);
      if (call !== null) {
        divisions.set(node, Evaluations.division(call.args, positions, typing));
      }
    }
    return { of, compounds, divisions };
  }

  /**
   * Every expression node of the program, its declarations in source order
   * and each outermost expression's nodes inside out: a node after every
   * node inside it
   */
  private static nodesInsideOut(program: IProgramSyntax): TExpression[] {
    return program.members.flatMap((member) =>
      DeclarationParts.of(member.declaration).flatMap((part) =>
        [...ExpressionNodes.of(part)].reverse(),
      ),
    );
  }

  private static operation(
    node: TExpressionOf<"unary" | "ternary" | "binary">,
    positions: IValuePositions,
    typing: ITypingContext,
  ): IEvaluation {
    const type = OperandTyper.operatorType(node, typing);
    // A Boolean operation, `!` and a negated literal are their own one leaf
    const leaves = OperandTyper.valueLeafExpressions(node).map((leaf) =>
      leaf === node ? type : OperandTyper.typeOf(leaf, typing),
    );
    return {
      type,
      origin: Evaluations.originOf(positions.sites.get(node)),
      overflow: OverflowBehaviorUtils.ofLeaves(leaves),
    };
  }

  /**
   * ADR-024: `y op<- b` is `y <- y op b`, so it runs at the composite of the
   * target's type and the value's leaves; a shift's count is no leaf of it.
   * Its overflow behavior is the target's own (#2621: ADR-044 saturates a
   * mix), and a target that declares none calls no helper.
   */
  private static compound(
    site: IAssignmentSyntax,
    positions: IValuePositions,
    typing: ITypingContext,
  ): IEvaluation {
    const at = positions.sites.get(site.value);
    const destination = at?.destination ?? null;
    const binary = CompoundOperator.binaryOf(site.operator);
    const shift = binary === "<<" || binary === ">>";
    return {
      type: OperandTyper.compositeOf([
        destination,
        ...(shift ? [] : OperandTyper.valueLeaves(site.value, typing)),
      ]),
      origin: Evaluations.originOf(at),
      overflow: destination?.overflow ?? null,
    };
  }

  /**
   * ADR-051: a safe division divides at its output's type, where its
   * numerator lands -- none when the output is no variable, which E0885
   * reports -- and saturates or wraps as `/` would over its numerator and
   * divisor, ADR-044's default when only literals are there (#2409)
   */
  private static division(
    args: readonly TExpression[],
    positions: IValuePositions,
    typing: ITypingContext,
  ): IEvaluation {
    const numerator = args[1];
    const at =
      numerator === undefined ? undefined : positions.sites.get(numerator);
    return {
      type: at?.destination ?? null,
      origin: Evaluations.originOf(at),
      overflow: OverflowBehaviorUtils.fromModifier(
        OverflowBehaviorUtils.ofLeaves(
          args
            .slice(1, 3)
            .flatMap((arg) => OperandTyper.valueLeaves(arg, typing)),
        ),
      ),
    };
  }

  /**
   * Where an evaluation's type comes from, by the site the walk placed it at:
   * a comparison's sides meet; an index, or a value the walk placed nowhere,
   * stands alone; any other site is the destination it lands in
   */
  private static originOf(at: IValueSite | undefined): TEvaluationOrigin {
    if (at === undefined) return { kind: "standalone" };
    switch (at.site.kind) {
      case "comparison":
        return { kind: "meeting" };
      case "index":
        return { kind: "standalone" };
      default:
        return { kind: "destination", site: at.site };
    }
  }
}

export default Evaluations;
