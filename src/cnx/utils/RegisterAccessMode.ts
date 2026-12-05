import TruthBit from "./TruthBit";
import type TRegisterAccessMode from "../types/TRegisterAccessMode";

/**
 * RegisterAccessMode — what a register member's access modifier means for a
 * write.
 *
 * ADR-004 gives a register member one of `rw`, `ro`, `wo`, `w1c`, `w1s`, and
 * ADR-072 Part 2 adds `w0c`. Every rule that turns on a mode asks one of three
 * questions, and `WRITES` answers all three, one row per mode:
 *
 * - Is a bit write a direct store, composed from nothing, never a
 *   read-modify-write? 2.1 Analyze asks it (a subscript of a direct store is
 *   evaluated once), and 2.3 Render emits the store.
 * - Which bit value does the hardware ignore? A direct store writes it into
 *   every bit outside the write, and E0872 rejects a write of nothing else.
 * - May a byte-aligned bit range be written through a narrower access (#187)?
 *   2.2 Plan decides the access.
 *
 * The set of modes was once written out three times, in two passes that
 * cannot import each other (#1450, #1668), and the parser kept a fourth list
 * of the modifier spellings. `WRITES` is keyed by `TRegisterAccessMode`, so a
 * mode the union gains without a row here fails to type-check, and
 * `isAccessMode` reads the same keys, so the parser's list is this one.
 * `output/` may not import `1-Analyze` (depcruise makes that an error), so the
 * only home every pass can reach is here, the same reason `CompositeType`
 * lives in `utils/`.
 */
class RegisterAccessMode {
  private static readonly WRITES: Readonly<
    Record<
      TRegisterAccessMode,
      {
        /** A bit write stores without reading the member first */
        readonly storedWithoutRead: boolean;
        /**
         * The bit value the hardware ignores in a direct store, or null for a
         * mode whose bits are read-modify-written. `wo` cannot be read, and
         * `w1s` and `w1c` act on a 1; all three fill with 0. `w0c` acts on a
         * 0, so it fills with 1 (ADR-072 Part 2).
         */
        readonly ignoredBit: 0 | 1 | null;
        /**
         * A byte-aligned, standard-width bit range is one narrower memory
         * access (#187: a data register's access width is the hardware's). A
         * `w0c` member is always stored whole: the 1s outside the write are
         * what leave its other flags alone (ADR-072 Part 2).
         */
        readonly narrowsByteAlignedRange: boolean;
      }
    >
  > = {
    rw: {
      storedWithoutRead: false,
      ignoredBit: null,
      narrowsByteAlignedRange: false,
    },
    ro: {
      storedWithoutRead: false,
      ignoredBit: null,
      narrowsByteAlignedRange: false,
    },
    wo: {
      storedWithoutRead: true,
      ignoredBit: 0,
      narrowsByteAlignedRange: true,
    },
    w1s: {
      storedWithoutRead: true,
      ignoredBit: 0,
      narrowsByteAlignedRange: true,
    },
    w1c: {
      storedWithoutRead: true,
      ignoredBit: 0,
      narrowsByteAlignedRange: true,
    },
    w0c: {
      storedWithoutRead: true,
      ignoredBit: 1,
      narrowsByteAlignedRange: false,
    },
  };

  /** Whether a modifier's spelling is an access mode the language has */
  static isAccessMode(text: string): text is TRegisterAccessMode {
    return Object.hasOwn(RegisterAccessMode.WRITES, text);
  }

  /**
   * True when writing a bit, a bit range or a bitmap field of this member
   * composes the stored value instead of reading the member back first.
   */
  static isStoredWithoutRead(accessMod: string | undefined): boolean {
    return RegisterAccessMode.rowOf(accessMod)?.storedWithoutRead ?? false;
  }

  /**
   * The bit value this member's hardware ignores in a direct store: what
   * fills every bit outside the write, and the one value a write of it has
   * no effect with (E0872). Null for a member that is read-modify-written.
   */
  static ignoredBit(accessMod: string | undefined): 0 | 1 | null {
    return RegisterAccessMode.rowOf(accessMod)?.ignoredBit ?? null;
  }

  /** Whether a byte-aligned bit range of this member is a narrower access */
  static narrowsByteAlignedRange(accessMod: string | undefined): boolean {
    return (
      RegisterAccessMode.rowOf(accessMod)?.narrowsByteAlignedRange ?? false
    );
  }

  /**
   * Whether `value`, written to `width` bits of a member whose hardware
   * ignores `ignoredBit`, writes that bit into every one of them, so the
   * write has no effect (E0872). The one answer for 2.1's diagnostic and
   * 2.3's assertion, judged on the bits the write stores:
   *
   * - One bit stores C's truth of the value, `TruthBit.of`, the rule
   *   `boolToInt` emits by: 0 for zero, 1 for anything else. So `w1c`'s
   *   `[3] <- 0` and `w0c`'s `[3] <- 2` are both rejected (review of #2604).
   * - Several bits store the value's low `width` bits (`storedBits`): every
   *   bit 0 is ignored by a write-1 member, every bit 1 by `w0c`. So `~0`,
   *   `-1` and `0x1F` written to 4 bits all store 0xF. A value too wide for
   *   its bits is a range error of its own (#2609, #2615); until that is
   *   reported first, this reports what the write stores.
   * - A width known only at run time is never wider than the member, so the
   *   value is judged at `storageWidth`: all ones (or zeros) over the member
   *   is all ones (or zeros) over every width written into it. With the
   *   storage unknown too, only the values that hold at every width are
   *   judged: 0 and -1 (third review of #2604).
   * - 2.1 passes the exact value, a bigint, so a u64 constant past 2^53 is
   *   judged bit for bit; a number past 2^53 is not exact, and is not judged.
   */
  static isIgnoredValue(
    ignoredBit: 0 | 1,
    value: number | bigint,
    width: number | null,
    storageWidth: number | null = null,
  ): boolean {
    if (width === 1) return TruthBit.of(Number(value)) === ignoredBit;
    const bits = width ?? storageWidth;
    if (bits !== null) {
      return (
        RegisterAccessMode.storedBits(value, bits) ===
        RegisterAccessMode.everyBit(ignoredBit, bits)
      );
    }
    const exact = RegisterAccessMode.exactOf(value);
    return exact !== null && exact === (ignoredBit === 0 ? 0n : -1n);
  }

  /**
   * The bits `value` stores when it is written to `width` of them: its low
   * `width` bits, as the write masks it. Null for a number past 2^53, which
   * is not exact.
   */
  static storedBits(value: number | bigint, width: number): bigint | null {
    const exact = RegisterAccessMode.exactOf(value);
    return exact === null ? null : BigInt.asUintN(width, exact);
  }

  /** `width` bits, each `bit` */
  private static everyBit(bit: 0 | 1, width: number): bigint {
    return bit === 0 ? 0n : (1n << BigInt(width)) - 1n;
  }

  /** A value as an exact bigint; null for a number that is not exact */
  private static exactOf(value: number | bigint): bigint | null {
    if (typeof value === "bigint") return value;
    return Number.isSafeInteger(value) ? BigInt(value) : null;
  }

  private static rowOf(accessMod: string | undefined) {
    return accessMod !== undefined && RegisterAccessMode.isAccessMode(accessMod)
      ? RegisterAccessMode.WRITES[accessMod]
      : undefined;
  }
}

export default RegisterAccessMode;
