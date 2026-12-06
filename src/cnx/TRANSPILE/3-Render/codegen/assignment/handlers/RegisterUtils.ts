/**
 * RegisterUtils
 * Shared utilities for register assignment handlers.
 *
 * Extracted from AccessPatternHandlers.ts and RegisterHandlers.ts to reduce duplication.
 */
import RegisterAccessMode from "../../../../../utils/RegisterAccessMode";
import RegisterAddress from "../../../../../utils/RegisterAddress";
import type IPlannedRegisterAccess from "../../../../2-Plan/types/IPlannedRegisterAccess";
import BitUtils from "../../../../../utils/BitUtils";
import invariant from "../../../../../utils/invariant";
import ComplianceAnnotations from "../../../../2-Plan/ComplianceAnnotations";
import CNX_TO_C_TYPE_MAP from "../../../../../utils/constants/TypeMappings";
import type IBitWidth from "../../../../../types/IBitWidth";
import type IWrittenValue from "../../types/IWrittenValue";
import type IAssignmentContext from "../../../../2-Plan/types/IAssignmentContext";

/** Result from MMIO optimization attempt */
interface IOptimizationResult {
  success: boolean;
  statement?: string;
}

/**
 * Utilities for register access patterns
 */
class RegisterUtils {
  /**
   * The comment above every `w0c` store: it is not the read-modify-write an
   * `rw` field gets, and an auditor must be able to tell why (ADR-072 Part 2)
   */
  private static readonly ZERO_TO_CLEAR_NOTE =
    "/* ADR-072 Part 2 / Issue #2588: a write-0-to-clear (w0c) register is stored whole, with 1 in every bit outside the write, which the hardware ignores (a read-modify-write would write back the 0 it read in every other flag, clearing a flag the hardware set between the read and the write). */";

  /**
   * Try to generate MMIO-optimized memory access for byte-aligned writes.
   * Returns success: true with statement if optimization applicable, false otherwise.
   */
  static tryGenerateMMIO(
    planned: IPlannedRegisterAccess | null,
    value: string,
  ): IOptimizationResult {
    // 2.2 decided which writes are one memory access, through what, and at
    // which address (#1991, #2022)
    if (planned === null) return { success: false };

    // The same renderer the register macro uses (ADR-072)
    const address = RegisterAddress.render(planned.address);

    return {
      success: true,
      statement: `*((volatile ${planned.cType}*)(${address})) = (${value});`,
    };
  }

  /** The value a direct store writes: its C, its fold, and 2.2's plan of it */
  static writtenValue(ctx: IAssignmentContext): IWrittenValue {
    return {
      text: ctx.generatedValue,
      folded: ctx.foldValue(),
      planned: ctx.plannedBitValue,
      // The typer names a cnx type (`u8`); the cast names its C type
      type: RegisterUtils.cTypeOf(ctx.valueIntegerType()),
    };
  }

  /** The rule that shaped each cast a `w0c` store's operand can take */
  private static readonly ZERO_TO_CLEAR_CASTS = {
    promoted: ComplianceAnnotations.ZERO_TO_CLEAR_PROMOTION,
    narrowedFirst: ComplianceAnnotations.ZERO_TO_CLEAR_NARROWED_FIRST,
    invertedWide: ComplianceAnnotations.ZERO_TO_CLEAR_INVERTED_WIDE,
  } as const;

  /** A value's cnx integer type as C names it, or null when it is not one */
  private static cTypeOf(type: string | null): string | null {
    return type === null ? null : (CNX_TO_C_TYPE_MAP[type] ?? null);
  }

  /**
   * A bit, a bit range or a bitmap field of a member stored without a read
   * (`wo`, `w1s`, `w1c`, `w0c`): never a read-modify-write. Every bit outside
   * the write is filled with the bit value the member's hardware ignores --
   * 0 for a write-1 member, 1 for `w0c` (ADR-072 Part 2) -- so the one
   * decision of how such a member is written is here, for all three targets.
   *
   * The value is never one E0872 rejects in pass 2.1 (#1322): a single
   * write-1 bit is emitted `REG = (1U << bit)`, so a zero reaching here would
   * be emitted as a set. The assertion holds the emission to the rule by the
   * value 2.2 folds for the write (`foldWrittenValue`), never its spelling,
   * and asks `RegisterAccessMode.isIgnoredValue`, the answer 2.1 reports
   * from. It runs before every form of the store, the narrower memory access
   * 2.2 planned for a byte-aligned range included (review of #2604).
   *
   * @param access - The member's access mode
   * @param bits - The target, its first bit, how many bits, the bits as
   *   written (`5`, `0, 8`) for the assertion's text, whether they are one
   *   bit (2.2's `BitmapFieldStep.writesOneBit`), the narrower memory
   *   access 2.2 planned for them, if any (#187), and the bits of the member
   *   a runtime width is judged across (`BitmapFieldStep.storageWidth`, the
   *   answer E0872 reads)
   * @param value - The generated value, its fold, and what 2.2 planned of it
   * @param storage - The target's C type, when known
   * @param annotate - Takes the note a `w0c` store carries above it,
   *   composed here once; the statement or the `for` header places it
   *   (`IAssignmentContext.annotate`)
   */
  static storeWithoutRead(
    access: string | undefined,
    bits: {
      readonly target: string;
      readonly offset: string | number;
      readonly width: number | IBitWidth;
      readonly written: string;
      readonly oneBit: boolean;
      readonly memoryAccess: IPlannedRegisterAccess | null;
      readonly storageWidth: number | null;
    },
    value: IWrittenValue,
    storage: string | undefined,
    annotate: (note: string) => void,
  ): string {
    const ignored = RegisterAccessMode.ignoredBit(access);
    invariant(
      ignored !== null,
      "only a member stored without a read reaches the direct store",
    );
    let width: number | null = 1;
    if (!bits.oneBit) {
      width =
        typeof bits.width === "number"
          ? bits.width
          : (bits.width.folded ?? null);
    }
    invariant(
      value.folded === undefined ||
        !RegisterAccessMode.isIgnoredValue(
          ignored,
          value.folded,
          width,
          bits.storageWidth,
        ),
      `a register bit is never written the value its hardware ignores -- ` +
        `E0872 rejects '${value.text}' on ${bits.target}[${bits.written}] in pass 2.1, before this runs`,
    );
    const narrower = RegisterUtils.tryGenerateMMIO(
      bits.memoryAccess,
      value.text,
    );
    if (narrower.success) return narrower.statement!;
    if (ignored === 0) {
      return bits.oneBit
        ? BitUtils.writeOnlySingleBit(
            bits.target,
            bits.offset,
            value.text,
            storage,
            value.folded,
          )
        : BitUtils.writeOnlyMultiBit(
            bits.target,
            bits.offset,
            bits.width,
            value.text,
            storage,
            value.planned,
          );
    }
    annotate(RegisterUtils.ZERO_TO_CLEAR_NOTE);
    // Each cast is C11's or MISRA's, not the obvious form: say so
    const source = {
      type: value.type,
      cast: (reason: keyof typeof RegisterUtils.ZERO_TO_CLEAR_CASTS): void => {
        annotate(
          ComplianceAnnotations.render(
            RegisterUtils.ZERO_TO_CLEAR_CASTS[reason],
          ),
        );
      },
    };
    return bits.oneBit
      ? BitUtils.zeroToClearSingleBit(
          bits.target,
          bits.offset,
          value.text,
          storage,
          value.folded,
          source,
        )
      : BitUtils.zeroToClearMultiBit(
          bits.target,
          bits.offset,
          bits.width,
          value.text,
          storage,
          value.planned,
          value.folded,
          source,
        );
  }
}

export default RegisterUtils;
