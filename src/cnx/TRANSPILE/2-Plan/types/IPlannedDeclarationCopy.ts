/**
 * 2.2's decision for a declaration initialized from another array (#1209),
 * which C cannot write as an initializer: the declaration is zeroed, then
 * filled by the call that makes the value, or copied into element by element
 * over `dimensions`, leading first. A string array's last dimension is its
 * characters' (`string<8>` is `[9]`).
 */
interface IPlannedDeclarationCopy {
  readonly dimensions: ReadonlyArray<number | string>;
  /** The value is a call that fills the declaration in place: no loop */
  readonly inPlace: boolean;
}

export default IPlannedDeclarationCopy;
