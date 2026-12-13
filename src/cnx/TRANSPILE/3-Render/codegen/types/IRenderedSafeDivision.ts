/** ADR-051: a `safe_div`/`safe_mod` call's helper, as 2.3 writes the call */
interface IRenderedSafeDivision {
  readonly name: string;
  /** ADR-044 (#2602): the bounds the call passes after the default, written */
  readonly bounds: readonly string[];
}

export default IRenderedSafeDivision;
