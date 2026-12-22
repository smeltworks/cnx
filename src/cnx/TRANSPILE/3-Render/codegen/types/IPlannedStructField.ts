/**
 * One field of a struct declaration, reduced to what the generator asks of it.
 *
 * #1445 box 3: `StructGenerator` read a `StructMemberContext` for a name and
 * three renders -- the C type, the dimensions written on the type
 * (`u8[16] data`) and the dimensions written after the name (`u8 data[16]`).
 * The C type is 2.2's, a callback's `_fp` typedef included (ADR-029);
 * everything else the generator decides comes from `input.symbols` and its
 * own rules.
 *
 * ## The two dimension renders are thunks, and that is not ceremony
 *
 * Each runs only on the branch that uses it, and the generator skips both
 * when the symbols carry tracked dimensions. Each can register effects, so
 * handing over rendered strings would emit effects for dimensions the field
 * does not write, which is a change to the output rather than to its shape.
 */
interface IPlannedStructField {
  readonly name: string;

  /** `u8 data[16]` -- dimensions written after the NAME. */
  readonly hasNameDimensions: boolean;

  /** `u8[16] data` -- dimensions written on the TYPE. */
  readonly hasTypeDimensions: boolean;

  /** The C type, as 2.2 writes every type */
  readonly cType: string;

  /** The rendered `[16]` from the type, or `""` when the type carries none. */
  readonly renderTypeDimensions: () => string;

  /** The rendered `[16]` from after the name, or `""` when there are none. */
  readonly renderNameDimensions: () => string;
}

export default IPlannedStructField;
