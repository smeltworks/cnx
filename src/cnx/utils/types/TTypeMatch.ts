/**
 * Whether two C types are one type, as the compiler tells types apart:
 * "unknown" where the run cannot say, which is never a mismatch
 */
type TTypeMatch = "match" | "mismatch" | "unknown";

export default TTypeMatch;
