/**
 * A whole array assigned its list (ADR-035, #1782): `a <- [1, 2, 3, 4]`.
 *
 * C has no array assignment, so `a = {1U, 2U, 3U, 4U};` does not compile. The
 * list initializes a temporary of the target's own type -- the declaration's
 * form, so a fill-all, a string or a struct element is written as it is
 * there -- and the temporary is copied element by element. Every element is
 * read before any is written, so `pair <- [pair[1], pair[0]]` swaps.
 */
import invariant from "../../../../../utils/invariant";
import IAssignmentContext from "../../../../2-Plan/types/IAssignmentContext";
import ArrayInitHelper from "../../helpers/ArrayInitHelper";
import UnnamedPlaceSpelling from "../../helpers/UnnamedPlaceSpelling";
import type IPlannedWholeArrayWrite from "../../../../2-Plan/types/IPlannedWholeArrayWrite";

const COPY_COMMENT =
  "/* ADR-035 / Issue #1782: C has no array assignment, so the list fills a temporary that is copied element by element. */";

function handleWholeArray(ctx: IAssignmentContext): string {
  const plan = ctx.plannedWholeArray;
  invariant(plan !== null, "2.2 planned this whole-array write");
  const state = ctx.state;
  // #2602: an element type C cannot spell is reached through its holder
  const unnamed = ctx.plannedUnnamedPlace;
  // #1209: another array is read straight from; a list fills a temporary
  const temp = plan.fromArray
    ? null
    : temporaryOf(ctx, plan, ctx.generatedValue);
  const lines = [
    // Only a temporary and a pointer spell the element type
    ...(unnamed !== null && (temp !== null || ctx.targetIndexHasSideEffect)
      ? [UnnamedPlaceSpelling.commentFor(state.cppMode)]
      : []),
    ...(temp === null
      ? [ArrayInitHelper.ARRAY_COPY_COMMENT]
      : [COPY_COMMENT, temp.declaration]),
  ];

  let target = ctx.renderTarget();
  if (ctx.targetIndexHasSideEffect) {
    // The target's subscripts are evaluated once, as a plain write's are;
    // the pointer keeps a volatile target's qualifier, so each write is one
    const reached = reachedOnce(ctx, plan, target);
    lines.push(...reached.lines);
    target = reached.target;
  }

  // ADR-044 (#2602): each element copied into a bounded array is narrowed
  const bounds = ctx.plannedStoreBounds;
  lines.push(
    ...ArrayInitHelper.elementCopy(
      target,
      temp === null
        ? { text: ctx.generatedValue, grouped: plan.groupedSource }
        : { text: temp.name, grouped: false },
      plan.dimensions,
      state,
      bounds === null
        ? undefined
        : (element) => ctx.narrowBounds(bounds, [element]),
    ),
  );
  return lines.join("\n");
}

/** The temporary a list fills, of the target's own type */
function temporaryOf(
  ctx: IAssignmentContext,
  plan: IPlannedWholeArrayWrite,
  list: string,
): { readonly name: string; readonly declaration: string } {
  const unnamed = ctx.plannedUnnamedPlace;
  if (unnamed === null) {
    return ArrayInitHelper.temporaryArray(plan, list, ctx.state);
  }
  return UnnamedPlaceSpelling.temporary(
    unnamed,
    list,
    ctx.renderTargetPrefix(unnamed.declaredOps),
    ctx.state,
  );
}

/** The target reached once, through a pointer to it or to its holder */
function reachedOnce(
  ctx: IAssignmentContext,
  plan: IPlannedWholeArrayWrite,
  target: string,
): { readonly lines: readonly string[]; readonly target: string } {
  const unnamed = ctx.plannedUnnamedPlace;
  if (unnamed !== null) {
    return UnnamedPlaceSpelling.reachedOnce(
      unnamed,
      {
        target,
        prefix: ctx.renderTargetPrefix,
        index: ctx.renderExpression,
        volatileTarget: plan.volatileTarget,
      },
      ctx.state,
    );
  }
  const pointer = ctx.state.getNextTempVarName();
  const qualifier = plan.volatileTarget ? "volatile " : "";
  const shape = plan.dimensions.map((size) => `[${size}]`).join("");
  return {
    lines: [
      `${qualifier}${UnnamedPlaceSpelling.named(plan.elementCType)} (*const ${pointer})${shape} = &${target};`,
    ],
    target: `(*${pointer})`,
  };
}

export default handleWholeArray;
