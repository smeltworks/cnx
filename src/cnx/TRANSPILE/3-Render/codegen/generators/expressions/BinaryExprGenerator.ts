/**
 * Binary Expression Generator
 *
 * Renders the binary precedence ladder:
 * - Logical: || (or), && (and)
 * - Equality: = (becomes ==), != with ADR-017 enum safety and ADR-045 string strcmp
 * - Relational: <, >, <=, >=
 * - Bitwise: |, ^, &
 * - Shift: <<, >> with validation
 * - Arithmetic: +, -, *, /, %
 *
 * Issue #235: Includes constant folding for compile-time constant expressions.
 *
 * ## It renders a plan; it does not read a tree (#1445 box 3)
 *
 * This was ten generators, one per grammar precedence level, recursing into
 * each other. They reduce to FOUR renderings plus a leaf: the levels differ in
 * which separator, which default operator and which extra rule applies, not in
 * what they do. `CodeGenerator.planBinaryExpr` walks the ladder and collapses
 * the single-child pass-through levels -- which is most levels of most expressions --
 * so a plan is only as deep as the expression's real operator nesting.
 *
 * ## Each operand is a thunk the planner did not evaluate
 *
 * 2.2 plans a comparison's operands, at any depth under it, with no expected
 * type, and each operand is written against its plan when it renders (#1991).
 * Issue #1032 is the cost of getting it wrong: `i32 < 0` emitting
 * `signedIdx < 0U`, promoted to unsigned by C's usual arithmetic conversions.
 */
import AdrProvenance from "../../../../../instrumentation/AdrProvenance";
import BinaryExprUtils from "./BinaryExprUtils";
import IGeneratorInput from "../IGeneratorInput";
import IGeneratorOutput from "../IGeneratorOutput";
import IGeneratorState from "../IGeneratorState";
import IOrchestrator from "../IOrchestrator";
import TGeneratorEffect from "../TGeneratorEffect";
import TPlannedBinaryExpr from "../../types/TPlannedBinaryExpr";
import type IPlannedLinksAtWidth from "../../types/IPlannedLinksAtWidth";
import invariant from "../../../../../utils/invariant";

/**
 * Render every operand, collecting their effects.
 */
const renderOperands = (
  operands: readonly (() => IGeneratorOutput)[],
  effects: TGeneratorEffect[],
): string[] =>
  operands.map((render) => {
    const result = render();
    effects.push(...result.effects);
    return result.code;
  });

/**
 * The operator between operand `index` and `index + 1`. 1.2 lowers each
 * operator between the two operands it joins (`TExpression`), so the list is
 * never short; #1790 replaced the `defaultOperator` that guessed a gap here
 * with this invariant, since the planner read the same gap a second way.
 */
const operatorAt = (operators: readonly string[], index: number): string => {
  const operator = operators[index];
  invariant(
    operator !== undefined,
    "1.2 lowers an operator between every two operands",
  );
  return operator;
};

/**
 * Join operand codes left to right, one link per operator: `link` writes
 * the link at `index` from the C so far and the next operand. Where
 * `atWidth` is given, each link `link` leaves as written is a whole-bitmap
 * operation, written at its bitmap's width (ADR-034).
 */
const foldLinks = (
  operandCodes: readonly string[],
  atWidth: IPlannedLinksAtWidth | null,
  link: (index: number, left: string, right: string) => string | null,
  operatorOf: (index: number) => string,
): string => {
  let result = operandCodes[0];
  for (let index = 0; index < operandCodes.length - 1; index++) {
    const right = operandCodes[index + 1];
    const written = link(index, result, right);
    if (written !== null) {
      result = written;
      continue;
    }
    result =
      atWidth !== null
        ? atWidth.render(result, operatorOf(index), right, index)
        : `${result} ${operatorOf(index)} ${right}`;
  }
  return result;
};

/** No link written another way */
const plainLink = (): null => null;

/**
 * Join operand codes with the operator between each pair.
 */
const joinWithOperators = (
  operandCodes: readonly string[],
  operators: readonly string[],
  mapOperator: ((operator: string) => string) | null,
  atWidth: IPlannedLinksAtWidth | null,
): string =>
  foldLinks(operandCodes, atWidth, plainLink, (index) => {
    const raw = operatorAt(operators, index);
    return mapOperator ? mapOperator(raw) : raw;
  });

/**
 * Issue #1152: Fold a chain of operands into saturating helper calls when the
 * expression's operands are of a `clamp` integer type.
 *
 * `clamp` is cnx's default overflow behavior (ADR-044), but it used to apply
 * only to compound assignment (`+<-`), so `c <- a + b` wrapped while
 * `c +<- b` saturated -- and `wrap` was indistinguishable from `clamp` in every
 * expression. Routing here makes the modifier mean the same thing wherever the
 * arithmetic is written, which is what lets a bounds guard built from
 * saturating values be trusted (#231).
 *
 * #1790: an operator with no helper stays plain C where it stands, so
 * `a * b / c` is `cnx_clamp_mul_u32(a, b) / c`. ADR-034: a whole-bitmap
 * link calls none, and is written at its bitmap's width.
 */
const renderLinks = (
  plan: Extract<TPlannedBinaryExpr, { kind: "arithmetic" }>,
  operandCodes: readonly string[],
): string => {
  const overflow = plan.overflow;
  if (overflow !== null) {
    invariant(
      overflow.operations.length === operandCodes.length - 1,
      "2.2 planned one overflow helper or none per operator",
    );
    // #1241: ADR-044's rule -- an integer expression is lowered to its
    // overflow helper calls rather than plain C arithmetic -- fired in 2.2,
    // which decided this chain's helpers.
    AdrProvenance.record("044", plan.adrLine, undefined, overflow.declaredAt);
  }
  return foldLinks(
    operandCodes,
    plan.atWidth,
    (index, left, right) => {
      const helper = overflow?.operations[index] ?? null;
      const reduction = overflow?.reductions?.[index] ?? null;
      if (reduction?.ofOperands === true) {
        return plan.narrow(reduction.narrowing, [left, right]);
      }
      const saturated =
        helper === null ? null : `${helper.name}(${left}, ${right})`;
      if (reduction === null) return saturated;
      // ADR-044 (#2602): a `clamp` link narrowed into its operands' bounds
      const link =
        saturated ?? `${left} ${operatorAt(plan.operators, index)} ${right}`;
      return plan.narrow(reduction.narrowing, [link]);
    },
    (index) => operatorAt(plan.operators, index),
  );
};

/**
 * Fold, clamp, or join an arithmetic chain.
 *
 * #1450: `analyze:duplication` reported the additive and multiplicative tails
 * as a nine-line clone. One arm serves both now, reading the operators the
 * plan carries.
 */
const renderArithmetic = (
  plan: Extract<TPlannedBinaryExpr, { kind: "arithmetic" }>,
): IGeneratorOutput => {
  const effects: TGeneratorEffect[] = [];
  const operandCodes = renderOperands(plan.renderOperands, effects);

  // Issue #235 / #1175: a constant chain is written as its value, which 2.2
  // decided by the one evaluator. Where any operand rendered as anything but a
  // plain integer -- a name, or a literal the context gave a `U` suffix -- the
  // chain is written as it always was.
  if (
    plan.constantValue !== null &&
    operandCodes.every(
      (code) => BinaryExprUtils.tryParseNumericLiteral(code) !== undefined,
    )
  ) {
    invariant(
      plan.overflow === null,
      `2.2 planned no clamp helper for a chain 2.3 folds (line ${plan.adrLine})`,
    );
    return { code: plan.constantValue, effects };
  }

  // Issue #1152, ADR-034: each link saturates, is computed at a bitmap's
  // width, or is plain C
  return { code: renderLinks(plan, operandCodes), effects };
};

/**
 * Render an equality or relational comparison.
 */
const renderComparison = (
  plan: Extract<TPlannedBinaryExpr, { kind: "comparison" }>,
): IGeneratorOutput => {
  const effects: TGeneratorEffect[] = [];

  // ADR-001 (#1585): `=` means equality -- the decision this ADR exists for.
  // Recorded once, ABOVE the string/non-string split, because both branches
  // below render that one decision: `strcmp(...) == 0` and `==`. `!=` is
  // unchanged from C and is not ADR-001's doing, so the planner leaves
  // `adrLine` undefined for a comparison that uses only `!=` -- occupancy must
  // not be invented for a cell where this ADR's rule never fired.
  AdrProvenance.record("001", plan.adrLine, undefined, "its-position");

  if (plan.strcmp) {
    // ADR-045: string comparison lowers to strcmp. 2.2 required <string.h>
    // when it planned the comparison, which 2.3 then renders (#1991).
    // #1373: 2.1 gives a string comparison exactly two operands (E0929)
    const operandCodes = renderOperands(plan.renderOperands, effects);
    const code = BinaryExprUtils.generateStrcmpCode(
      operandCodes[0],
      operandCodes[1],
      plan.strcmp.operator,
    );

    return { code, effects };
  }

  // Issue #1032: 2.2 plans the operands with no expected type (#1991). MISRA 7.2's U
  // suffix applies to assignments, not comparisons -- `i32 < 0` becoming
  // `signedIdx < 0U` changes semantics under C's integer promotion.
  const operandCodes = renderOperands(plan.renderOperands, effects);

  return {
    code: joinWithOperators(
      operandCodes,
      plan.operators,
      plan.mapOperator,
      null,
    ),
    effects,
  };
};

/**
 * Render the binary expression a plan describes.
 */
const generateBinaryExpr = (
  plan: TPlannedBinaryExpr,
  _input: IGeneratorInput,
  _state: IGeneratorState,
  _orchestrator: IOrchestrator,
): IGeneratorOutput => {
  switch (plan.kind) {
    case "leaf":
      return { code: plan.render(), effects: [] };

    case "join": {
      const effects: TGeneratorEffect[] = [];
      const operandCodes = renderOperands(plan.renderOperands, effects);
      return {
        code: foldLinks(operandCodes, plan.atWidth, plainLink, () =>
          plan.separator.trim(),
        ),
        effects,
      };
    }

    case "comparison":
      return renderComparison(plan);

    case "shift": {
      // #1322: the shift amount (MISRA 12.2, E0873) is checked in pass 2.1.
      const effects: TGeneratorEffect[] = [];
      const operandCodes = renderOperands(plan.renderOperands, effects);
      return {
        code: joinWithOperators(
          operandCodes,
          plan.operators,
          null,
          plan.atWidth,
        ),
        effects,
      };
    }

    case "arithmetic":
      return renderArithmetic(plan);
  }
};

export default generateBinaryExpr;
