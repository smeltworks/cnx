/**
 * Special assignment handlers (ADR-065).
 *
 * Handles special compound assignment operations:
 * - ATOMIC_RMW: atomic counter +<- 1
 * - OVERFLOW_HELPER: clamp u8 saturated +<- 200, wrap i32 q /<- d
 * - BITMAP_COMPOUND_CLAMP: control +<- 1 on a whole bitmap (ADR-034)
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
  if (AssignmentClassifier.compoundOverflow(ctx) !== null) {
    AdrProvenance.record(
      "044",
      ctx.targetLine,
      undefined,
      ctx.targetDeclaredAt,
    );
  }

  // ADR-034 (#2583): a whole bitmap's result is clamped where it is computed
  const clamp = ctx.plannedBitmapClamp;
  return ctx.state.requireGenerator().generateAtomicRMW(
    target,
    ctx.cOp,
    ctx.generatedValue,
    // #1179: the value 2.2 found atomic, however the target spells it
    atomic,
    AssignmentClassifier.compoundOverflow(ctx)?.name ?? null,
    clamp === null
      ? null
      : (computed) => EnumFieldClamp.ofResult(clamp, computed, ctx.state),
  );
}

/**
 * A compound write whose target's subscript has a side effect, so the
 * target is reached once through a temporary pointer: the write reads the
 * element as well as writing it. `volatile` because it may address a
 * volatile element, and adding a qualifier to a pointer is always valid C.
 */
function throughTemporary(
  ctx: IAssignmentContext,
  target: string,
  cType: string,
  annotation: string,
  value: (element: string) => string,
): string {
  const element = ctx.state.getNextTempVarName();
  return `${annotation}\n{ volatile ${cType}* ${element} = &${target}; *${element} = ${value(`*${element}`)}; }`;
}

const HOISTED_CLAMP_ANNOTATION =
  "/* ADR-044 / Issue #1887: target reached once through a temp (its subscript has a side effect, and the overflow helper reads the element as well as writing it). */";

/**
 * Handle overflow-clamped compound assignment: clamp u8 saturated +<- 200
 *
 * Generates calls to cnx_clamp_add_u8, cnx_wrap_div_i32, etc. Classified only
 * when `AssignmentClassifier.compoundOverflow` names a helper.
 */
function handleOverflowHelper(ctx: IAssignmentContext): string {
  const overflow = AssignmentClassifier.compoundOverflow(ctx);
  invariant(
    overflow !== null,
    "OVERFLOW_HELPER is classified only with a helper",
  );
  const target = ctx.renderTarget();

  // #1241: ADR-044's rule firing on the COMPOUND form. The expression form
  // (`a <- a + b`) records in BinaryExprGenerator; this is the `a +<- b` path,
  // which reaches a different decision and would otherwise leave every
  // compound-only fixture without a derivable context.
  AdrProvenance.record("044", ctx.targetLine, undefined, ctx.targetDeclaredAt);
  const helper = overflow.name;
  if (!ctx.targetIndexHasSideEffect) {
    return `${target} = ${helper}(${target}, ${ctx.generatedValue});`;
  }

  // #1887: `arr[next()] +<- 1` calls next() once, as `+=` did
  return throughTemporary(
    ctx,
    target,
    TYPE_MAP[overflow.cnxType] ?? overflow.cnxType,
    HOISTED_CLAMP_ANNOTATION,
    (element) => `${helper}(${element}, ${ctx.generatedValue})`,
  );
}

const HOISTED_BITMAP_CLAMP_ANNOTATION =
  "/* ADR-034 / Issue #2583: target reached once through a temp (its subscript has a side effect, and the clamp reads the bitmap as well as writing it). */";

/**
 * ADR-034 (#2583): a compound assignment to a whole bitmap, `control +<- 1`.
 * Each field takes its own bits of the result, and each enum-typed field's
 * is clamped to its enum's nearest member.
 */
function handleBitmapCompoundClamp(ctx: IAssignmentContext): string {
  const clamp = ctx.plannedBitmapClamp;
  invariant(
    clamp !== null,
    "BITMAP_COMPOUND_CLAMP is classified only with a clamp",
  );
  const operator = COMPOUND_TO_BINARY[ctx.cOp];
  invariant(
    operator !== undefined,
    `2.2 clamps only a compound write with a binary form (${ctx.cOp})`,
  );
  const target = ctx.renderTarget();
  const result = (read: string): string =>
    EnumFieldClamp.ofResult(
      clamp,
      `${read} ${operator} ${ctx.generatedValue}`,
      ctx.state,
    );
  if (!ctx.targetIndexHasSideEffect) {
    return `${target} = ${result(target)};`;
  }
  // `bitmaps[next()] +<- 1` calls next() once, as `+=` would
  return throughTemporary(
    ctx,
    target,
    clamp.cType,
    HOISTED_BITMAP_CLAMP_ANNOTATION,
    result,
  );
}

/**
 * All special handlers for registration.
 */
const specialHandlers: ReadonlyArray<[AssignmentKind, TAssignmentHandler]> = [
  [AssignmentKind.ATOMIC_RMW, handleAtomicRMW],
  [AssignmentKind.OVERFLOW_HELPER, handleOverflowHelper],
  [AssignmentKind.BITMAP_COMPOUND_CLAMP, handleBitmapCompoundClamp],
];

export default specialHandlers;
