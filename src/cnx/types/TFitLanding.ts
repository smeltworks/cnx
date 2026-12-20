/** How a value lands in the place `TypeFit` judges it against (#1498) */
type TFitLanding =
  /** Stored whole: an initializer, an assignment, a return, an argument */
  | "store"
  /** Converted by a cast to the cast's type (ADR-024) */
  | "cast"
  /**
   * The operand of a compound assignment, `s +<- 1`: stored as the
   * operation's result. An enum's compound is E0857's and E0925's, not
   * E0428's (ADR-017); every other pair is judged as a store
   */
  | "compound";

export default TFitLanding;
