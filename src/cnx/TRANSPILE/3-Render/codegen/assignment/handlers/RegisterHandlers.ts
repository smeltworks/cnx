/**
 * Register bit assignment handlers (ADR-065).
 *
 * Handles assignments to register bits:
 * - REGISTER_BIT: GPIO7.DR_SET[LED_BIT] <- true
 * - REGISTER_BIT_RANGE: GPIO7.DR_SET[0, 8] <- value
 * - REGISTER_MEMORY_MAPPED: Width-appropriate MMIO access
 *
 * However the register is spelled -- bare, a scope's own bare name, `this.`,
 * `Scope.` or `global.` -- the typer names the member (#2185).
 */
import AssignmentKind from "../../../../../types/AssignmentKind";
import IAssignmentContext from "../../../../2-Plan/types/IAssignmentContext";
import BitUtils from "../../../../../utils/BitUtils";
import DeclaredTypeFacts from "../../../../../utils/DeclaredTypeFacts";
import TAssignmentHandler from "./TAssignmentHandler";
import RegisterUtils from "./RegisterUtils";
import RegisterAccessMode from "../../../../../utils/RegisterAccessMode";
import BitmapFieldStep from "../../../../../utils/BitmapFieldStep";
import invariant from "../../../../../utils/invariant";
import type IBitWidth from "../../../../../types/IBitWidth";

/**
 * The C type a register member's bits are written in: a bitmap member's
 * backing integer (#2251: a bit of its field is a bit of it), else its own
 */
function storageOf(
  ctx: IAssignmentContext,
  memberName: string,
): string | undefined {
  const symbols = ctx.state.symbols!;
  const bitmap = DeclaredTypeFacts.registerMemberBitmap(symbols, memberName);
  if (bitmap !== null) return symbols.bitmapBackingType.get(bitmap) ?? bitmap;
  return symbols.registerMemberCTypes.get(memberName);
}

/**
 * The direct store of a bit or a bit range of a member stored without a read.
 * What the typer and 2.2 decided about the write -- one bit or more (the
 * classifier routed it by this same answer), the planned memory access, the
 * member's storage width -- is read here once for both
 */
function storeBits(
  ctx: IAssignmentContext,
  accessMod: string | undefined,
  storage: string | undefined,
  bits: {
    readonly target: string;
    readonly offset: string;
    readonly width: number | IBitWidth;
    readonly written: string;
  },
): string {
  return RegisterUtils.storeWithoutRead(
    accessMod,
    {
      ...bits,
      oneBit: BitmapFieldStep.writesOneBit(ctx.target.last, null),
      memoryAccess: ctx.plannedRegisterAccess,
      storageWidth: BitmapFieldStep.storageWidth(ctx.target.last),
    },
    RegisterUtils.writtenValue(ctx),
    storage,
    ctx.annotate,
  );
}

/**
 * A bit of a register member. A member stored without a read (`wo`, `w1s`,
 * `w1c`, `w0c`) takes the value it is given: a runtime value the hardware
 * ignores is written as it is (#1775, ADR-072 Part 2).
 */
function writeRegisterBit(ctx: IAssignmentContext, memberName: string): string {
  const accessMod = ctx.state.symbols!.registerMemberAccess.get(memberName);
  const storage = storageOf(ctx, memberName);
  const bitIndex = ctx.renderSubscript(0);
  // ADR-072: `GPIO1__DR` for an instance, `port->DR` through a parameter
  const target = ctx.renderBitTarget();

  if (RegisterAccessMode.isStoredWithoutRead(accessMod)) {
    return storeBits(ctx, accessMod, storage, {
      target,
      offset: bitIndex,
      width: 1,
      written: bitIndex,
    });
  }

  return BitUtils.singleBitWrite(
    target,
    bitIndex,
    ctx.generatedValue,
    storage,
    ctx.foldValue(),
  );
}

/**
 * A bit range of a register member. A member stored without a read takes a
 * plain write, as a byte-aligned memory access when 2.2 planned one, at the
 * address it planned (#2022); never for `w0c`, which is stored whole
 * (ADR-072 Part 2).
 */
function writeRegisterBitRange(
  ctx: IAssignmentContext,
  memberName: string,
): string {
  const accessMod = ctx.state.symbols!.registerMemberAccess.get(memberName);
  const storage = storageOf(ctx, memberName);
  const start = ctx.renderSubscript(0);
  // With its fold (#1096): a register's `[0, W]` masked a runtime `1U << 32`.
  // The fold is 2.1's, made once and stored, the width E0872 judged; read
  // here, as every bit write reads it
  const last = ctx.postfixOps.at(-1);
  invariant(
    last?.kind === "subscript",
    "a register bit range ends in a subscript: the classifier routed it here",
  );
  const width = { text: ctx.renderSubscript(1), folded: last.foldWidth() };
  const target = ctx.renderBitTarget();

  if (RegisterAccessMode.isStoredWithoutRead(accessMod)) {
    return storeBits(ctx, accessMod, storage, {
      target,
      offset: start,
      width,
      written: `${start}, ${width.text}`,
    });
  }

  return BitUtils.multiBitWrite(
    target,
    start,
    width,
    ctx.generatedValue,
    storage,
    ctx.plannedBitValue,
  );
}

/**
 * The register member the typer names, however the register was spelled --
 * `R.M`, a scope's own bare `R.M`, `this.R.M`, `S.R.M` (#2185)
 */
function memberOf(ctx: IAssignmentContext): string {
  const member = ctx.target.last?.beforeRegisterMember;
  invariant(member, "the classifier routes a register member's bits here");
  return member;
}

/**
 * Handle register single bit: GPIO7.DR_SET[LED_BIT] <- true
 */
function handleRegisterBit(ctx: IAssignmentContext): string {
  return writeRegisterBit(ctx, memberOf(ctx));
}

/**
 * Handle register bit range: GPIO7.DR_SET[0, 8] <- value
 */
function handleRegisterBitRange(ctx: IAssignmentContext): string {
  return writeRegisterBitRange(ctx, memberOf(ctx));
}

/**
 * All register handlers for registration.
 */
const registerHandlers: ReadonlyArray<[AssignmentKind, TAssignmentHandler]> = [
  [AssignmentKind.REGISTER_BIT, handleRegisterBit],
  [AssignmentKind.REGISTER_BIT_RANGE, handleRegisterBitRange],
];

export default registerHandlers;
