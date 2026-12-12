/**
 * The type arms that can name a header's type, and so carry 1.4's reading of
 * it (#2531): a struct and an enum, which 1.3 guesses a header's name to be
 * by its spelling, and an external type. The one list: `THeaderNamedType` is
 * the type it names, and `TTypeUtils.isHeaderNamed` the test.
 */
const HEADER_NAMED_KINDS = ["struct", "enum", "external"] as const;

export default HEADER_NAMED_KINDS;
