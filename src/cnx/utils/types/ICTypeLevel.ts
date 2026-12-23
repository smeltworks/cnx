/**
 * The qualifiers of one level of a C type: its base's, or one pointer's or
 * reference's own (`CTypeIdentity`)
 */
interface ICTypeLevel {
  readonly isConst: boolean;
  readonly isVolatile: boolean;
  readonly isRestrict: boolean;
}

export default ICTypeLevel;
