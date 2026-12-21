/**
 * The place a whole array lands in, as E0866 names it (ADR-014, ADR-035). A
 * parameter takes the caller's array by reference; every other place copies
 * the array in, element by element
 */
type TArrayPlace = "parameter" | "target" | "declaration" | "return type";

export default TArrayPlace;
