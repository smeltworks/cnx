/**
 * Special assignment handlers (ADR-065).
 *
 * Handles special compound assignment operations:
 * - ATOMIC_RMW: atomic counter +<- 1
 * - ATOMIC_STORE: ticks <- 0, an atomic value wider than the word (#1414)
 * - OVERFLOW_HELPER: clamp u8 saturated +<- 200, wrap i32 q /<- d, and
 *   any compound into a bounded place, wrap(0, 9) u8 digit -<- 1 (#2602)
 * - BITMAP_COMPOUND: control +<- 1 on a whole bitmap (ADR-034)
 */
import AssignmentKind from "../../../../../types/AssignmentKind";
import IAssignmentContext from "../../../../2-Plan/types/IAssignmentContext";
import AssignmentClassifier from "../../../../2-Plan/AssignmentClassifier";
import TAssignmentHandler from "./TAssignmentHandler";
import AdrProvenance from "../../../../../instrumentation/AdrProvenance";
import TYPE_MAP from "../../../../2-Plan/types/TYPE_MAP";
import invariant from "../../../../../utils/invariant";
import COMPOUND_TO_BINARY from "../../../../2-Plan/types/COMPOUND_TO_BINARY";
import EnumFieldClamp from "../../helpers/EnumFieldClamp";
import BitmapWidthMask from "../../../../2-Plan/BitmapWidthMask";
import type TClampResult from "../../../../types/TClampResult";
import OverflowLink from "../../helpers/OverflowLink";
import type IPlannedLinkReduction from "../../../../2-Plan/types/IPlannedLinkReduction";
import type IPlannedOverflowHelper from "../../../../../types/IPlannedOverflowHelper";

/**
 * Handle atomic read-modify-write: atomic counter +<- 1
 *
 * Delegates to CodeGenerator's generateAtomicRMW, in the form 2.2 planned:
 * LDREX/STREX or the masked region. Whether the inner
 * operation saturates is the classifier's decision, passed in.
 */
function handleAtomicRMW(ctx: IAssignmentContext): string {
  const atomic = ctx.atomic;
  invariant(atomic !== null, "2.2 planned every atomic 2.3 writes");
  const target = ctx.renderTarget();
  // #1790 review: ADR-044's rule firing inside the read-modify-write, as
  // handleOverflowHelper records it for the plain compound
  recordOverflow(ctx);

  // ADR-034: a whole bitmap's result is at its width, and clamped where it
  // is computed (#2583); ADR-044 (#2602): a bounded place's ends inside its
  // bounds. Either calls its own overflow helper
  const reduction = ctx.plannedBounds;
  const result =
    bitmapResult(ctx) ??
    (reduction === null ? null : boundedResult(ctx, reduction));
  return ctx.state.requireGenerator().generateAtomicRMW(
    target,
    ctx.cOp,
    ctx.generatedValue,
    // #1179: the value 2.2 found atomic, however the target spells it
    atomic,
    result === null
      ? (AssignmentClassifier.compoundOverflow(ctx)?.name ?? null)
      : null,
    result,
  );
}

/**
 * ADR-049 Q4 (#1414): a plain store of an atomic value wider than the
 * target's word, in the form 2.2 planned: the stored value replaces the
 * value read, as a bit write's computed value does (#2200)
 */
function handleAtomicStore(ctx: IAssignmentContext): string {
  const atomic = ctx.atomic;
  invariant(
    atomic?.whole === true,
    "ATOMIC_STORE is classified only for a store 2.2 planned whole",
  );
  return ctx.state
    .requireGenerator()
    .generateAtomicStore(
      ctx.renderTarget(),
      ctx.generatedValue,
      atomic,
      (_read, value) => value,
    );
}

/**
 * #1241: ADR-044's rule firing on a compound write that calls an overflow
 * helper. The expression form (`a <- a + b`) records in BinaryExprGenerator;
 * the compound forms reach a different decision and would otherwise leave
 * every compound-only fixture without a derivable context.
 */
function recordOverflow(ctx: IAssignmentContext): void {
  if (
    AssignmentClassifier.compoundOverflow(ctx) === null &&
    ctx.plannedBounds === null
  ) {
    return;
  }
  AdrProvenance.record("044", ctx.targetLine, undefined, ctx.targetDeclaredAt);
}

/**
 * ADR-034: a compound on a whole bitmap, `left operator right`, at the
 * bitmap's width -- through the ADR-044 helper 2.2 planned for a `+`, `-`
 * or `*` that saturates there, else computed and reduced -- then through
 * the clamp of its enum-typed fields where 2.2 planned one (#2583); null
 * when the target is no whole bitmap
 */
function bitmapResult(ctx: IAssignmentContext): TClampResult {
  const width = ctx.plannedBitmapWidth;
  const clamp = ctx.plannedBitmapClamp;
  invariant(
    clamp === null || width !== null,
    "2.2 clamps only a compound it computes at a bitmap's width",
  );
  if (width === null) return null;
  const saturating = AssignmentClassifier.compoundOverflow(ctx);
  return (left, operator, right) => {
    const result =
      saturating === null
        ? BitmapWidthMask.operation(width, left, operator, right, ctx.state)
        : `${saturating.name}(${left}, ${right})`;
    return clamp === null ? result : EnumFieldClamp.ofAtWidth(clamp, result);
  };
}

/**
 * ADR-044 (#2602): a compound write into a bounded place, its one link
 * written as a link of `x <- x op v` is (`OverflowLink`)
 */
function boundedResult(
  ctx: IAssignmentContext,
  reduction: IPlannedLinkReduction,
): (left: string, operator: string, right: string) => string {
  const helper = AssignmentClassifier.compoundOverflow(ctx);
  return (left, operator, right) =>
    OverflowLink.reduced(
      left,
      operator,
      right,
      helper,
      reduction,
      ctx.narrowBounds,
    );
}

/**
 * `target = result(target)`, the one way a compound write that reads its
 * target in a helper is written. A target whose subscript has a side effect
 * is reached once through a temporary pointer, since the write reads the
 * element as well as writing it. `volatile` because it may address a
 * volatile element, and adding a qualifier to a pointer is always valid C.
 */
function writeThrough(
  ctx: IAssignmentContext,
  cType: string,
  annotation: string,
  result: (read: string) => string,
): string {
  const target = ctx.renderTarget();
  if (!ctx.targetIndexHasSideEffect) {
    return `${target} = ${result(target)};`;
  }
  const element = ctx.state.getNextTempVarName();
  return `${annotation}\n{ volatile ${cType}* ${element} = &${target}; *${element} = ${result(`*${element}`)}; }`;
}

/** The binary operator of the compound write `ctx` renders */
function binaryOperatorOf(ctx: IAssignmentContext): string {
  const operator = COMPOUND_TO_BINARY[ctx.cOp];
  invariant(
    operator !== undefined,
    `2.2 reads a compound write in a helper only with a binary form (${ctx.cOp})`,
  );
  return operator;
}

const HOISTED_CLAMP_ANNOTATION =
  "/* ADR-044 / Issue #1887: target reached once through a temp (its subscript has a side effect, and the overflow helper reads the element as well as writing it). */";

/**
 * Handle overflow-clamped compound assignment: clamp u8 saturated +<- 200
 *
 * Generates calls to cnx_clamp_add_u8, cnx_wrap_div_i32, etc., and keeps a
 * bounded place inside its bounds (#2602). Classified only when
 * `AssignmentClassifier.compoundOverflow` names a helper or 2.2 planned the
 * place's bounds.
 */
function handleOverflowHelper(ctx: IAssignmentContext): string {
  recordOverflow(ctx);
  const reduction = ctx.plannedBounds;
  // #1887: `arr[next()] +<- 1` calls next() once, as `+=` did
  if (reduction !== null) {
    const bounded = boundedResult(ctx, reduction);
    const operator = binaryOperatorOf(ctx);
    return writeThrough(
      ctx,
      cTypeOf(reduction.narrowing.helper),
      HOISTED_CLAMP_ANNOTATION,
      (read) => bounded(read, operator, ctx.generatedValue),
    );
  }
  const overflow = AssignmentClassifier.compoundOverflow(ctx);
  invariant(
    overflow !== null,
    "OVERFLOW_HELPER is classified only with a helper or bounds",
  );
  return writeThrough(
    ctx,
    cTypeOf(overflow),
    HOISTED_CLAMP_ANNOTATION,
    (read) => `${overflow.name}(${read}, ${ctx.generatedValue})`,
  );
}

/** The C type a helper reads its target at */
function cTypeOf(helper: IPlannedOverflowHelper): string {
  return TYPE_MAP[helper.cnxType] ?? helper.cnxType;
}

const HOISTED_BITMAP_ANNOTATION =
  "/* ADR-034: target reached once through a temp (its subscript has a side effect, and the operation at the bitmap's width reads the bitmap as well as writing it). */";

/**
 * ADR-034: a compound assignment to a whole bitmap, `control +<- 1`, at
 * the bitmap's width, as its form written whole is: a `+`, `-` or `*`
 * saturates there (ADR-044). Each field takes its own bits of the result,
 * and each enum-typed field's is clamped to its enum's nearest member
 * (#2583).
 */
function handleBitmapCompound(ctx: IAssignmentContext): string {
  recordOverflow(ctx);
  const atWidth = bitmapResult(ctx);
  const width = ctx.plannedBitmapWidth;
  invariant(
    atWidth !== null && width !== null,
    "BITMAP_COMPOUND is classified only with a width",
  );
  const operator = binaryOperatorOf(ctx);
  // `bitmaps[next()] +<- 1` calls next() once, as `+=` would
  return writeThrough(ctx, width.cType, HOISTED_BITMAP_ANNOTATION, (read) =>
    atWidth(read, operator, ctx.generatedValue),
  );
}

/**
 * All special handlers for registration.
 */
const specialHandlers: ReadonlyArray<[AssignmentKind, TAssignmentHandler]> = [
  [AssignmentKind.ATOMIC_RMW, handleAtomicRMW],
  [AssignmentKind.ATOMIC_STORE, handleAtomicStore],
  [AssignmentKind.OVERFLOW_HELPER, handleOverflowHelper],
  [AssignmentKind.BITMAP_COMPOUND, handleBitmapCompound],
];

export default specialHandlers;
