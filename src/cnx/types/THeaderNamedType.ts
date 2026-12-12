import type HEADER_NAMED_KINDS from "./HEADER_NAMED_KINDS";
import type TType from "./TType";

/** A type arm that can name a header's type (`HEADER_NAMED_KINDS`, #2531) */
type THeaderNamedType = Extract<
  TType,
  { kind: (typeof HEADER_NAMED_KINDS)[number] }
>;

export default THeaderNamedType;
