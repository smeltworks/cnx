/** How a value lands in the place `TypeFit` judges it against (#1498) */
type TFitLanding =
  /** Stored whole: an initializer, an assignment, a return, an argument */
  | "store"
  /** Converted by a cast to the cast's type (ADR-024) */
  | "cast";

export default TFitLanding;
