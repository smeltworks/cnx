/**
 * ADR-030 (#2275): which struct holds which, for the whole run, as
 * `StructHolds.derive` settled it.
 */
interface IStructHolds {
  /**
   * By C name, a struct's place in the order C defines the run's structs in:
   * each one after every struct it holds. A scope declares its types in any
   * order (ADR-016), so this is the order of the source only where no struct
   * holds one declared below it.
   */
  readonly rankByCName: ReadonlyMap<string, number>;

  /**
   * The structs from `held` to `holder`, each one a field of the one before
   * it holds, as their authors name them: `held` first and `holder` last.
   * Null when `held` does not hold `holder`, itself or through others. A
   * struct that does cannot be a field of `holder`: the two would hold each
   * other.
   */
  chainTo(held: string, holder: string): readonly string[] | null;
}

export default IStructHolds;
