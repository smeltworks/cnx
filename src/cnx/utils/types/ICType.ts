/** One C type as the compiler tells types apart */
interface ICType {
  readonly base: string;
  /** `*` per pointer level, then `&` for a C++ reference */
  readonly indirection: string;
  /** Whether what the pointer points at is const; meaningless with none */
  readonly pointeeConst: boolean;
  /** Whether what the pointer points at is volatile; meaningless with none */
  readonly pointeeVolatile: boolean;
  /** The base's own qualifiers where there is no pointer: a typedef's `const` */
  readonly baseConst: boolean;
  readonly baseVolatile: boolean;
}

export default ICType;
