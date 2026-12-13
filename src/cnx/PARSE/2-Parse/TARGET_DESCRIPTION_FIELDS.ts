/**
 * ADR-049: the target description schema, the version the catalog's
 * `TARGET_SCHEMA_VERSION` names (`TargetDescriptions` checks it).
 *
 * Typed over every key of `ITargetDescription`, so tsc refuses a field this
 * table forgets, and the validator refuses a catalog whose `struct
 * TargetDescription` disagrees with it. The allowed values are the ADR's.
 *
 * `fact` says whether a field changes what a program means, which is what
 * decides three rules at once -- what `equal` compares, what a program may
 * give as a description pragma, and what every row and every inline
 * description must give. `optional` says only whether one may leave a field
 * out, and the two are separate: `name` is required without being a fact, and
 * the fields that pick a compiler or a machine are neither.
 */
import type ITargetDescription from "../../types/ITargetDescription";
import type ITargetFieldSpec from "./types/ITargetFieldSpec";

const TARGET_DESCRIPTION_FIELDS: {
  readonly [K in keyof ITargetDescription]-?: ITargetFieldSpec;
} = {
  name: { kind: "string", fact: false, optional: false },
  word_size: {
    kind: "unsigned",
    fact: true,
    optional: false,
    allowed: [8, 16, 32, 64],
  },
  ldrex_strex: { kind: "boolean", fact: true, optional: false },
  basepri: { kind: "boolean", fact: true, optional: false },
  interrupt_mask: { kind: "boolean", fact: true, optional: false },
  char_bits: { kind: "unsigned", fact: true, optional: false, allowed: [8] },
  char_signed: { kind: "boolean", fact: true, optional: false },
  short_bits: { kind: "unsigned", fact: true, optional: false, allowed: [16] },
  int_bits: {
    kind: "unsigned",
    fact: true,
    optional: false,
    allowed: [16, 32],
  },
  long_bits: {
    kind: "unsigned",
    fact: true,
    optional: false,
    allowed: [32, 64],
  },
  long_long_bits: {
    kind: "unsigned",
    fact: true,
    optional: false,
    allowed: [64],
  },
  size_t_bits: {
    kind: "unsigned",
    fact: true,
    optional: false,
    allowed: [16, 32, 64],
  },
  pointer_bits: {
    kind: "unsigned",
    fact: true,
    optional: false,
    allowed: [16, 32, 64],
  },
  float_bits: { kind: "unsigned", fact: true, optional: false, allowed: [32] },
  double_bits: {
    kind: "unsigned",
    fact: true,
    optional: false,
    allowed: [32, 64],
  },
  long_double_bits: {
    kind: "unsigned",
    fact: true,
    optional: false,
    allowed: [32, 64, 96, 128],
  },
  big_endian: { kind: "boolean", fact: true, optional: false },
  short_enums: { kind: "boolean", fact: true, optional: false },
  external_identifier_chars: {
    kind: "unsigned",
    fact: true,
    optional: false,
    min: 6,
  },
  internal_identifier_chars: {
    kind: "unsigned",
    fact: true,
    optional: false,
    min: 31,
  },
  toolchain_triple: { kind: "string", fact: false, optional: true },
  toolchain_cpu: { kind: "string", fact: false, optional: true },
  host_platform: { kind: "string", fact: false, optional: true },
};

export default TARGET_DESCRIPTION_FIELDS;
